from decimal import Decimal

from django.test import TestCase
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.accounts.models import User
from apps.catalog.models import Category, Product
from apps.purchasing.models import PurchaseOrder, PurchaseOrderItem, Supplier
from apps.purchasing.services import cancel, create_po, mark_ordered, update_po
from core.exceptions import InvalidStatusTransition


class PurchaseOrderServiceTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username="po-service-admin",
            full_name="PO Service Admin",
            password="Strong-po-service-admin-42",
            role=User.Role.ADMIN,
        )
        self.supplier = Supplier.objects.create(name="PO Supplier")
        self.category = Category.objects.create(name="PO Category")
        self.product = Product.objects.create(
            sku="PO-SERVICE-1",
            name="PO Service Product",
            category=self.category,
            unit_cost="100.00",
            selling_price="140.00",
            reorder_level=2,
            quantity_on_hand=0,
        )

    def line(self, quantity=5, cost="100.00"):
        return {
            "product": self.product,
            "quantity_ordered": quantity,
            "unit_cost": Decimal(cost),
        }

    def test_create_po_starts_draft_with_lines(self):
        po = create_po(
            actor=self.admin,
            supplier_id=self.supplier.id,
            lines=[self.line()],
        )

        self.assertEqual(po.status, PurchaseOrder.Status.DRAFT)
        self.assertEqual(po.items.count(), 1)
        item = po.items.get()
        self.assertEqual(item.quantity_ordered, 5)
        self.assertEqual(item.quantity_received, 0)

    def test_update_draft_replaces_lines(self):
        po = create_po(
            actor=self.admin,
            supplier_id=self.supplier.id,
            lines=[self.line(quantity=5)],
        )

        updated = update_po(
            po=po,
            actor=self.admin,
            validated_data={
                "notes": "Updated",
                "lines": [self.line(quantity=8, cost="95.00")],
            },
        )

        self.assertEqual(updated.notes, "Updated")
        self.assertEqual(updated.items.count(), 1)
        item = updated.items.get()
        self.assertEqual(item.quantity_ordered, 8)
        self.assertEqual(item.unit_cost, Decimal("95.00"))

    def test_update_draft_does_not_mutate_validated_data(self):
        po = create_po(
            actor=self.admin,
            supplier_id=self.supplier.id,
            lines=[self.line(quantity=5)],
        )
        validated_data = {
            "notes": "Updated",
            "lines": [self.line(quantity=8, cost="95.00")],
        }

        update_po(po=po, actor=self.admin, validated_data=validated_data)

        self.assertIn("lines", validated_data)
        self.assertEqual(validated_data["notes"], "Updated")
        self.assertEqual(validated_data["lines"][0]["quantity_ordered"], 8)

    def test_update_rejects_every_non_draft_status(self):
        for status in (
            PurchaseOrder.Status.ORDERED,
            PurchaseOrder.Status.PARTIALLY_RECEIVED,
            PurchaseOrder.Status.RECEIVED,
            PurchaseOrder.Status.CANCELLED,
        ):
            with self.subTest(status=status):
                po = PurchaseOrder.objects.create(
                    supplier=self.supplier,
                    created_by=self.admin,
                    status=status,
                )
                with self.assertRaises(InvalidStatusTransition):
                    update_po(
                        po=po,
                        actor=self.admin,
                        validated_data={"lines": [self.line()]},
                    )

    def test_service_rejects_readonly_po_and_line_fields(self):
        po = create_po(
            actor=self.admin,
            supplier_id=self.supplier.id,
            lines=[self.line()],
        )

        with self.assertRaises(ValidationError):
            update_po(
                po=po,
                actor=self.admin,
                validated_data={"status": "RECEIVED"},
            )

        line = self.line()
        line["quantity_received"] = 3
        with self.assertRaises(ValidationError):
            create_po(
                actor=self.admin,
                supplier_id=self.supplier.id,
                lines=[line],
            )

    def test_mark_ordered_accepts_draft_only(self):
        po = create_po(
            actor=self.admin,
            supplier_id=self.supplier.id,
            lines=[self.line()],
        )

        ordered = mark_ordered(po=po, actor=self.admin)
        self.assertEqual(ordered.status, PurchaseOrder.Status.ORDERED)

        with self.assertRaises(InvalidStatusTransition):
            mark_ordered(po=ordered, actor=self.admin)

    def test_mark_ordered_rejects_partial_received_received_and_cancelled(self):
        for status in (
            PurchaseOrder.Status.PARTIALLY_RECEIVED,
            PurchaseOrder.Status.RECEIVED,
            PurchaseOrder.Status.CANCELLED,
        ):
            with self.subTest(status=status):
                po = PurchaseOrder.objects.create(
                    supplier=self.supplier,
                    created_by=self.admin,
                    status=status,
                )
                with self.assertRaises(InvalidStatusTransition):
                    mark_ordered(po=po, actor=self.admin)

    def test_cancel_accepts_draft_ordered_and_partially_received(self):
        for status in (
            PurchaseOrder.Status.DRAFT,
            PurchaseOrder.Status.ORDERED,
            PurchaseOrder.Status.PARTIALLY_RECEIVED,
        ):
            with self.subTest(status=status):
                po = PurchaseOrder.objects.create(
                    supplier=self.supplier,
                    created_by=self.admin,
                    status=status,
                )
                cancelled = cancel(po=po, actor=self.admin)
                self.assertEqual(cancelled.status, PurchaseOrder.Status.CANCELLED)

    def test_cancel_rejects_received_and_cancelled(self):
        for status in (
            PurchaseOrder.Status.RECEIVED,
            PurchaseOrder.Status.CANCELLED,
        ):
            with self.subTest(status=status):
                po = PurchaseOrder.objects.create(
                    supplier=self.supplier,
                    created_by=self.admin,
                    status=status,
                )
                with self.assertRaises(InvalidStatusTransition):
                    cancel(po=po, actor=self.admin)

    def test_cancel_partial_preserves_received_quantity(self):
        po = PurchaseOrder.objects.create(
            supplier=self.supplier,
            created_by=self.admin,
            status=PurchaseOrder.Status.PARTIALLY_RECEIVED,
        )
        item = PurchaseOrderItem.objects.create(
            po=po,
            product=self.product,
            quantity_ordered=5,
            quantity_received=2,
            unit_cost="100.00",
        )

        cancelled = cancel(po=po, actor=self.admin)
        item.refresh_from_db()

        self.assertEqual(cancelled.status, PurchaseOrder.Status.CANCELLED)
        self.assertEqual(item.quantity_received, 2)

    def test_update_rejects_inactive_supplier(self):
        po = create_po(
            actor=self.admin,
            supplier_id=self.supplier.id,
            lines=[self.line()],
        )
        inactive_supplier = Supplier.objects.create(
            name="Inactive PO Supplier",
            is_active=False,
        )

        with self.assertRaises(ValidationError) as error:
            update_po(
                po=po,
                actor=self.admin,
                validated_data={"supplier": inactive_supplier},
            )

        self.assertIn("supplier", error.exception.detail)

    def test_update_reuses_line_validation_guards(self):
        po = create_po(
            actor=self.admin,
            supplier_id=self.supplier.id,
            lines=[self.line()],
        )
        inactive_product = Product.objects.create(
            sku="PO-INACTIVE-1",
            name="Inactive Product",
            category=self.category,
            unit_cost="10.00",
            selling_price="20.00",
            reorder_level=1,
            is_active=False,
        )

        invalid_lines_cases = (
            ("non_positive_qty", [self.line(quantity=0)]),
            ("negative_cost", [self.line(cost="-1.00")]),
            ("duplicate_product", [self.line(quantity=1), self.line(quantity=2)]),
            (
                "inactive_product",
                [
                    {
                        "product": inactive_product,
                        "quantity_ordered": 1,
                        "unit_cost": Decimal("10.00"),
                    }
                ],
            ),
        )
        for name, bad_lines in invalid_lines_cases:
            with self.subTest(case=name):
                with self.assertRaises(ValidationError):
                    update_po(
                        po=po,
                        actor=self.admin,
                        validated_data={"lines": bad_lines},
                    )

    def test_mark_ordered_and_cancel_reject_non_admin_actor(self):
        keeper = User.objects.create_user(
            username="po-service-keeper",
            full_name="PO Service Keeper",
            password="Strong-po-service-keeper-42",
            role=User.Role.STOREKEEPER,
        )
        po = create_po(
            actor=self.admin,
            supplier_id=self.supplier.id,
            lines=[self.line()],
        )

        with self.assertRaises(PermissionDenied):
            mark_ordered(po=po, actor=keeper)
        with self.assertRaises(PermissionDenied):
            cancel(po=po, actor=keeper)
