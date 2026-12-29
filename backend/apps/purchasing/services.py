from django.db import transaction
from django.db.models.deletion import ProtectedError
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.accounts.models import User
from apps.catalog.models import Product

from core.exceptions import InvalidStatusTransition, ResourceInUse

from .models import PurchaseOrder, PurchaseOrderItem, Supplier


def _lock_active_supplier(supplier_id: int) -> Supplier:
    # Avoid .first() because Oracle rejects LIMIT/OFFSET with SELECT FOR UPDATE.
    suppliers = list(
        Supplier.objects.select_for_update()
        .defer("image")
        .filter(id=supplier_id, is_active=True)
    )
    if not suppliers:
        raise ValidationError({"supplier": ["Active supplier not found."]})
    return suppliers[0]


def _lock_po_line_products(lines: list) -> dict[int, Product]:
    if not lines:
        raise ValidationError({"lines": ["At least one line is required."]})

    product_ids = []
    for line in lines:
        if "quantity_received" in line:
            raise ValidationError(
                {"quantity_received": ["This field is read-only."]}
            )
        if line["quantity_ordered"] <= 0:
            raise ValidationError(
                {"quantity_ordered": ["Quantity must be greater than zero."]}
            )
        if line["unit_cost"] < 0:
            raise ValidationError(
                {"unit_cost": ["Unit cost cannot be negative."]}
            )
        product = line["product"]
        product_id = product.id if isinstance(product, Product) else int(product)
        if product_id in product_ids:
            raise ValidationError({"lines": ["Duplicate products are not allowed."]})
        product_ids.append(product_id)

    products = {
        product.id: product
        for product in Product.objects.select_for_update()
        .defer("image")
        .filter(id__in=product_ids, is_active=True)
        .order_by("id")
    }
    if len(products) != len(product_ids):
        raise ValidationError({"lines": ["All products must be active."]})
    return products


def _create_po_items(
    po: PurchaseOrder,
    lines: list,
    products: dict[int, Product],
) -> None:
    for line in lines:
        product = line["product"]
        product_id = product.id if isinstance(product, Product) else int(product)
        PurchaseOrderItem.objects.create(
            po=po,
            product=products[product_id],
            quantity_ordered=line["quantity_ordered"],
            quantity_received=0,
            unit_cost=line["unit_cost"],
        )


@transaction.atomic
def create_po(
    *,
    actor: User,
    supplier_id: int,
    lines: list,
    order_date=None,
    expected_date=None,
    notes=None,
) -> PurchaseOrder:
    if actor.role != User.Role.ADMIN:
        raise PermissionDenied()
    if order_date and expected_date and expected_date < order_date:
        raise ValidationError(
            {"expected_date": ["Expected date cannot be before order date."]}
        )

    supplier = _lock_active_supplier(supplier_id)
    products = _lock_po_line_products(lines)

    po = PurchaseOrder.objects.create(
        supplier=supplier,
        status=PurchaseOrder.Status.DRAFT,
        order_date=order_date,
        expected_date=expected_date,
        notes=notes,
        created_by=actor,
    )
    _create_po_items(po, lines, products)
    return po


@transaction.atomic
def update_po(*, po: PurchaseOrder, actor: User, validated_data: dict) -> PurchaseOrder:
    if actor.role != User.Role.ADMIN:
        raise PermissionDenied()

    readonly_fields = {
        "status",
        "po_number",
        "created_by",
        "quantity_received",
    }
    supplied_readonly = readonly_fields.intersection(validated_data)
    if supplied_readonly:
        raise ValidationError(
            {
                field: ["This field is read-only."]
                for field in sorted(supplied_readonly)
            }
        )

    locked_supplier = None
    if "supplier" in validated_data:
        raw_supplier = validated_data["supplier"]
        supplier_id = (
            raw_supplier.id if isinstance(raw_supplier, Supplier) else int(raw_supplier)
        )
        # Lock Supplier before PurchaseOrder/Product to match create_po lock order.
        locked_supplier = _lock_active_supplier(supplier_id)

    locked_po = (
        PurchaseOrder.objects.select_for_update()
        .select_related("supplier")
        .defer("supplier__image")
        .get(id=po.id)
    )
    if locked_po.status != PurchaseOrder.Status.DRAFT:
        raise InvalidStatusTransition(
            current_status=locked_po.status,
            requested_action="update",
        )

    # Keep caller-owned serializer data intact; services may be reused by other
    # callers, and mutating their input makes retry/debug behavior surprising.
    lines = validated_data.get("lines")
    order_date = validated_data.get("order_date", locked_po.order_date)
    expected_date = validated_data.get("expected_date", locked_po.expected_date)
    if order_date and expected_date and expected_date < order_date:
        raise ValidationError(
            {"expected_date": ["Expected date cannot be before order date."]}
        )
    editable_fields = {
        "supplier",
        "order_date",
        "expected_date",
        "notes",
    }
    for field, value in validated_data.items():
        if field == "lines":
            continue
        if field not in editable_fields:
            raise ValidationError(
                {field: ["This field is not editable."]}
            )
        if field == "supplier":
            locked_po.supplier = locked_supplier
        else:
            setattr(locked_po, field, value)
    locked_po.save()

    if lines is not None:
        products = _lock_po_line_products(lines)
        PurchaseOrderItem.objects.filter(po=locked_po).delete()
        _create_po_items(locked_po, lines, products)

    return locked_po


@transaction.atomic
def mark_ordered(*, po: PurchaseOrder, actor: User) -> PurchaseOrder:
    if actor.role != User.Role.ADMIN:
        raise PermissionDenied()
    locked_po = PurchaseOrder.objects.select_for_update().get(id=po.id)
    if locked_po.status != PurchaseOrder.Status.DRAFT:
        raise InvalidStatusTransition(
            current_status=locked_po.status,
            requested_action="mark-ordered",
        )
    locked_po.status = PurchaseOrder.Status.ORDERED
    locked_po.save(update_fields=["status", "updated_at"])
    return locked_po


@transaction.atomic
def cancel(*, po: PurchaseOrder, actor: User) -> PurchaseOrder:
    if actor.role != User.Role.ADMIN:
        raise PermissionDenied()
    locked_po = PurchaseOrder.objects.select_for_update().get(id=po.id)
    allowed = {
        PurchaseOrder.Status.DRAFT,
        PurchaseOrder.Status.ORDERED,
        PurchaseOrder.Status.PARTIALLY_RECEIVED,
    }
    if locked_po.status not in allowed:
        raise InvalidStatusTransition(
            current_status=locked_po.status,
            requested_action="cancel",
        )
    locked_po.status = PurchaseOrder.Status.CANCELLED
    locked_po.save(update_fields=["status", "updated_at"])
    return locked_po


@transaction.atomic
def delete_supplier(*, supplier: Supplier) -> None:
    locked = (
        Supplier.objects.select_for_update()
        .defer("image")
        .get(pk=supplier.pk)
    )
    reason = (
        f"Cannot delete supplier '{locked.name}' because it is referenced by "
        "existing purchase orders."
    )
    if locked.purchase_orders.exists():
        raise ResourceInUse(reason)
    try:
        locked.delete()
    except ProtectedError:
        raise ResourceInUse(reason)
