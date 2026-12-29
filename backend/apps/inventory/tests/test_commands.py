import uuid
from io import StringIO

from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connection
from django.db.models import F, Sum
from django.test import TestCase
from django.test.utils import CaptureQueriesContext

from apps.accounts.models import User
from apps.catalog.models import Category, Product
from apps.inventory.models import ProductSerial, StockDocument, StockTransaction
from apps.inventory.services import verify_stock_cache
from apps.purchasing.models import PurchaseOrder, PurchaseOrderItem, Supplier


class VerifyStockCommandTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username="verify-stock-admin",
            full_name="Verify Stock Admin",
            password="Strong-verify-stock-admin-42",
            role=User.Role.ADMIN,
        )
        self.category = Category.objects.create(name="Verify Stock Category")
        self.supplier = Supplier.objects.create(name="Verify Stock Supplier")
        self.product = Product.objects.create(
            sku="VERIFY-001",
            name="Verify Stock Product",
            category=self.category,
            unit_cost="10.00",
            selling_price="20.00",
            reorder_level=2,
            quantity_on_hand=0,
        )

    def create_ledger_quantity(self, quantity):
        purchase_order = PurchaseOrder.objects.create(
            supplier=self.supplier,
            created_by=self.admin,
            status=PurchaseOrder.Status.RECEIVED,
        )
        po_item = PurchaseOrderItem.objects.create(
            po=purchase_order,
            product=self.product,
            quantity_ordered=quantity,
            quantity_received=quantity,
            unit_cost="10.00",
        )
        document = StockDocument.objects.create(
            doc_type=StockDocument.DocumentType.RECEIPT,
            po=purchase_order,
            request_key=str(uuid.uuid4()),
            created_by=self.admin,
        )
        StockTransaction.objects.create(
            doc=document,
            product=self.product,
            quantity_change=quantity,
            balance_after=quantity,
            unit_cost="10.00",
            po_item=po_item,
        )
        self.product.quantity_on_hand = quantity
        self.product.save(update_fields=["quantity_on_hand", "updated_at"])

    def test_clean_data_reports_no_mismatch(self):
        mismatches = verify_stock_cache(repair=False)

        self.assertEqual(mismatches, [])

        output = StringIO()
        call_command("verify_stock", stdout=output)

        self.assertIn("no mismatches found", output.getvalue())

    def test_tampered_cache_is_detected_without_repair(self):
        self.create_ledger_quantity(3)
        self.product.quantity_on_hand = 9
        self.product.save(update_fields=["quantity_on_hand", "updated_at"])
        document_count = StockDocument.objects.count()
        transaction_count = StockTransaction.objects.count()

        mismatches = verify_stock_cache(repair=False)

        self.assertEqual(len(mismatches), 1)
        self.assertEqual(mismatches[0]["id"], self.product.id)
        self.assertEqual(mismatches[0]["cached"], 9)
        self.assertEqual(mismatches[0]["ledger"], 3)
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity_on_hand, 9)
        self.assertEqual(StockDocument.objects.count(), document_count)
        self.assertEqual(StockTransaction.objects.count(), transaction_count)

        output = StringIO()
        with self.assertRaises(CommandError) as ctx:
            call_command("verify_stock", stdout=output)
        self.assertIn("cached=9, ledger=3", output.getvalue())
        self.assertIn("1 mismatch(es) found", str(ctx.exception))

    def test_repair_rebuilds_cache_without_editing_ledger(self):
        self.create_ledger_quantity(3)
        self.product.quantity_on_hand = 9
        self.product.save(update_fields=["quantity_on_hand", "updated_at"])
        document_ids = list(StockDocument.objects.values_list("id", flat=True))
        transaction_ids = list(
            StockTransaction.objects.values_list("id", "quantity_change")
        )

        repaired = verify_stock_cache(repair=True)

        self.assertEqual(len(repaired), 1)
        self.assertTrue(repaired[0]["repaired"])
        self.assertEqual(repaired[0]["cached"], 9)
        self.assertEqual(repaired[0]["ledger"], 3)
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity_on_hand, 3)
        self.assertEqual(
            list(StockDocument.objects.values_list("id", flat=True)),
            document_ids,
        )
        self.assertEqual(
            list(
                StockTransaction.objects.values_list("id", "quantity_change")
            ),
            transaction_ids,
        )

        output = StringIO()
        call_command("verify_stock", stdout=output)
        self.assertIn("no mismatches found", output.getvalue())

    def test_serial_count_mismatch_is_detected(self):
        self.product.tracks_serial = 1
        self.product.quantity_on_hand = 1
        self.product.save(update_fields=["tracks_serial", "quantity_on_hand", "updated_at"])

        mismatches = verify_stock_cache(repair=False)

        self.assertEqual(len(mismatches), 1)
        self.assertEqual(mismatches[0]["id"], self.product.id)
        self.assertEqual(mismatches[0]["cached"], 1)
        self.assertEqual(mismatches[0]["ledger"], 0)
        self.assertEqual(mismatches[0]["serial_count"], 0)

    def test_serial_count_mismatch_is_not_repaired_by_serial_mutation(self):
        purchase_order = PurchaseOrder.objects.create(
            supplier=self.supplier,
            created_by=self.admin,
            status=PurchaseOrder.Status.RECEIVED,
        )
        po_item = PurchaseOrderItem.objects.create(
            po=purchase_order,
            product=self.product,
            quantity_ordered=1,
            quantity_received=1,
            unit_cost="10.00",
        )
        document = StockDocument.objects.create(
            doc_type=StockDocument.DocumentType.RECEIPT,
            po=purchase_order,
            request_key=str(uuid.uuid4()),
            created_by=self.admin,
        )
        txn = StockTransaction.objects.create(
            doc=document,
            product=self.product,
            quantity_change=1,
            balance_after=1,
            unit_cost="10.00",
            po_item=po_item,
        )
        self.product.tracks_serial = 1
        self.product.quantity_on_hand = 1
        self.product.save(update_fields=["tracks_serial", "quantity_on_hand", "updated_at"])
        serial = ProductSerial.objects.create(
            product=self.product,
            serial_number="VERIFY-SERIAL-1",
            status=ProductSerial.Status.OUT,
            in_txn=txn,
            out_txn=txn,
        )

        mismatches = verify_stock_cache(repair=True)

        self.assertEqual(len(mismatches), 1)
        self.assertFalse(mismatches[0]["repaired"])
        self.assertEqual(mismatches[0]["serial_count"], 0)
        serial.refresh_from_db()
        self.assertEqual(serial.status, ProductSerial.Status.OUT)

        repair_output = StringIO()
        with self.assertRaises(CommandError) as ctx:
            call_command("verify_stock", "--repair", stdout=repair_output)
        self.assertIn("SERIAL MISMATCH PRODUCT", repair_output.getvalue())
        self.assertIn("1 unrepaired mismatch(es) remain", str(ctx.exception))

    def test_product_with_no_ledger_rows_repairs_to_zero(self):
        self.product.quantity_on_hand = 7
        self.product.save(update_fields=["quantity_on_hand", "updated_at"])

        output = StringIO()
        call_command("verify_stock", "--repair", stdout=output)

        self.assertIn("cached=7, ledger=0", output.getvalue())
        self.product.refresh_from_db()
        ledger_quantity = (
            StockTransaction.objects.filter(product=self.product).aggregate(
                quantity=Sum("quantity_change")
            )["quantity"]
            or 0
        )
        self.assertEqual(self.product.quantity_on_hand, ledger_quantity)
        self.assertEqual(ledger_quantity, 0)

    def test_verification_uses_bounded_ledger_queries(self):
        second_product = Product.objects.create(
            sku="VERIFY-002",
            name="Second Verify Stock Product",
            category=self.category,
            unit_cost="10.00",
            selling_price="20.00",
            reorder_level=2,
            quantity_on_hand=0,
            is_active=False,
        )

        with CaptureQueriesContext(connection) as queries:
            mismatches = verify_stock_cache(repair=False)

        self.assertEqual(mismatches, [])
        self.assertLessEqual(len(queries), 2)
        self.assertTrue(second_product.is_active is False)

    def test_repair_handles_multiple_active_and_inactive_mismatches(self):
        inactive_product = Product.objects.create(
            sku="VERIFY-INACTIVE",
            name="Inactive Verify Stock Product",
            category=self.category,
            unit_cost="10.00",
            selling_price="20.00",
            reorder_level=2,
            quantity_on_hand=5,
            is_active=False,
        )
        second_product = Product.objects.create(
            sku="VERIFY-002",
            name="Second Verify Stock Product",
            category=self.category,
            unit_cost="10.00",
            selling_price="20.00",
            reorder_level=2,
            quantity_on_hand=4,
        )

        repaired = verify_stock_cache(repair=True)

        self.assertEqual(
            {record["id"] for record in repaired},
            {inactive_product.id, second_product.id},
        )
        inactive_product.refresh_from_db()
        second_product.refresh_from_db()
        self.assertEqual(inactive_product.quantity_on_hand, 0)
        self.assertEqual(second_product.quantity_on_hand, 0)


class SeedDemoCommandTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username="seed-demo-admin",
            full_name="Seed Demo Admin",
            password="Strong-seed-demo-admin-42",
            role=User.Role.ADMIN,
        )

    def test_seed_demo_populates_realistic_catalog_history_and_passes_verify_stock(self):
        from apps.catalog.services import LOW_STOCK_Q, OUT_OF_STOCK_Q
        from apps.reports.services import get_dashboard_summary

        output = StringIO()
        call_command("seed_demo", stdout=output)
        self.assertIn("Demo data seeded", output.getvalue())

        self.assertEqual(Category.objects.count(), 10)
        self.assertEqual(Supplier.objects.count(), 10)
        self.assertGreaterEqual(Product.objects.count(), 30)
        self.assertFalse(
            Product.objects.filter(selling_price__lte=F("unit_cost")).exists()
        )
        self.assertGreaterEqual(Product.objects.filter(tracks_serial=1).count(), 3)
        self.assertGreater(Product.objects.filter(LOW_STOCK_Q).count(), 0)
        self.assertGreater(Product.objects.filter(OUT_OF_STOCK_Q).count(), 0)
        self.assertGreater(
            Product.objects.filter(
                quantity_on_hand__gt=F("reorder_level")
            ).count(),
            0,
        )

        po_statuses = set(PurchaseOrder.objects.values_list("status", flat=True))
        self.assertEqual(
            po_statuses,
            {
                PurchaseOrder.Status.DRAFT,
                PurchaseOrder.Status.ORDERED,
                PurchaseOrder.Status.PARTIALLY_RECEIVED,
                PurchaseOrder.Status.RECEIVED,
                PurchaseOrder.Status.CANCELLED,
            },
        )
        summary = get_dashboard_summary(30)
        self.assertEqual(summary["alert_counts"]["overdue_purchase_orders"], 2)

        self.assertGreater(
            StockDocument.objects.filter(
                doc_type=StockDocument.DocumentType.ADJUSTMENT
            ).count(),
            0,
        )
        self.assertGreater(
            ProductSerial.objects.filter(
                status=ProductSerial.Status.IN_STOCK
            ).count(),
            0,
        )
        self.assertGreater(
            ProductSerial.objects.filter(
                status=ProductSerial.Status.OUT
            ).count(),
            0,
        )

        verify_out = StringIO()
        call_command("verify_stock", stdout=verify_out)
        self.assertIn("no mismatches found", verify_out.getvalue())

        counts_before = (
            Category.objects.count(),
            Supplier.objects.count(),
            Product.objects.count(),
            PurchaseOrder.objects.count(),
            StockDocument.objects.count(),
            StockTransaction.objects.count(),
            ProductSerial.objects.count(),
        )
        second_output = StringIO()
        call_command("seed_demo", stdout=second_output)
        self.assertIn("Demo data already exists", second_output.getvalue())
        counts_after = (
            Category.objects.count(),
            Supplier.objects.count(),
            Product.objects.count(),
            PurchaseOrder.objects.count(),
            StockDocument.objects.count(),
            StockTransaction.objects.count(),
            ProductSerial.objects.count(),
        )
        self.assertEqual(counts_after, counts_before)

    def test_seed_demo_reset_replaces_old_data_and_keeps_users(self):
        legacy_cat = Category.objects.create(name="Legacy Bike")
        Supplier.objects.create(name="Legacy Supplier")
        Product.objects.create(
            sku="LEG-001",
            name="Legacy Item",
            category=legacy_cat,
            unit_cost="10.00",
            selling_price="20.00",
            reorder_level=2,
        )

        call_command("seed_demo", "--reset", stdout=StringIO())

        self.assertTrue(User.objects.filter(pk=self.admin.pk).exists())
        self.assertFalse(Category.objects.filter(name="Legacy Bike").exists())
        self.assertEqual(Category.objects.count(), 10)
        self.assertEqual(Supplier.objects.count(), 10)
        call_command("verify_stock", stdout=StringIO())
