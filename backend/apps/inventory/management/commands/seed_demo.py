from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.catalog.models import Category, Product
from apps.inventory.models import ProductSerial, StockDocument, StockTransaction
from apps.inventory.services import adjust_stock, issue_stock, receive_stock
from apps.purchasing.models import PurchaseOrder, PurchaseOrderItem, Supplier
from apps.purchasing.services import cancel, create_po, mark_ordered


SEED_TAG = "SHARK_SEED_V2"
LOCAL_DB_HOSTS = ("localhost", "127.0.0.1", "::1", "[::1]")

CATEGORIES = [
    ("Laptops", "Ultrabooks, business laptops, and mobile workstations"),
    ("Smartphones", "Unlocked 5G smartphones and flagship handsets"),
    ("Tablets", "Productivity tablets, e-readers, and stylus bundles"),
    ("Monitors", "IPS, OLED, and high-refresh desktop displays"),
    ("Audio", "Wireless headphones, earbuds, studio mics, and speakers"),
    ("Networking", "Wi-Fi routers, mesh systems, and managed switches"),
    ("Storage", "NVMe SSDs, external drives, and NAS storage"),
    ("Peripherals", "Keyboards, mice, webcams, and docking stations"),
    ("Accessories", "GaN chargers, cables, hubs, and power banks"),
    ("Wearables", "Smartwatches, fitness bands, and health trackers"),
]

SUPPLIERS = [
    (
        "Northstar Circuit Co.",
        "Elena Vance",
        "555-0101",
        "orders@northstar-circuit.example.invalid",
        "410 Harbor Ave, Seattle",
    ),
    (
        "Redwood Tech Distribution",
        "Marcus Chen",
        "555-0102",
        "sales@redwood-tech.example.invalid",
        "882 Oak Blvd, San Jose",
    ),
    (
        "Bluepeak Electronics Supply",
        "Priya Nair",
        "555-0103",
        "supply@bluepeak-elec.example.invalid",
        "120 Summit Rd, Denver",
    ),
    (
        "Silverline Components Ltd.",
        "David Okafor",
        "555-0104",
        "desk@silverline-comp.example.invalid",
        "74 Canal St, Chicago",
    ),
    (
        "Harborview Digital Wholesale",
        "Hannah Park",
        "555-0105",
        "wholesale@harborview-dig.example.invalid",
        "205 Pier Way, Boston",
    ),
    (
        "Crestwood Micro Systems",
        "Tomas Alvarez",
        "555-0106",
        "orders@crestwood-micro.example.invalid",
        "519 Cedar Ln, Austin",
    ),
    (
        "Vanguard Display Group",
        "Mei-Ling Wu",
        "555-0107",
        "sales@vanguard-display.example.invalid",
        "310 Mercer Dr, Portland",
    ),
    (
        "Ironclad Audio Logistics",
        "Liam Brooks",
        "555-0108",
        "dispatch@ironclad-audio.example.invalid",
        "630 Sound Ave, Nashville",
    ),
    (
        "Pacific Rim Peripherals",
        "Sofia Morales",
        "555-0109",
        "orders@pacific-periph.example.invalid",
        "901 Bayshore Dr, San Diego",
    ),
    (
        "Summit Silicon Partners",
        "Noah Lindqvist",
        "555-0110",
        "partners@summit-silicon.example.invalid",
        "145 Ridge Pkwy, Atlanta",
    ),
]

# (sku, name, category, unit_cost, selling_price, reorder_level, tracks_serial, description)
PRODUCTS = [
    # Laptops (3)
    ("LAP-TP14-01", "ThinkPad X1 Carbon Gen 12", "Laptops", "1180.00", "1549.00", 3, 1, "14-inch business ultrabook, 16GB RAM, 512GB SSD"),
    ("LAP-MBA15-02", "MacBook Air 15 M3 16GB", "Laptops", "1090.00", "1399.00", 3, 1, "15-inch Liquid Retina laptop with M3 chip"),
    ("LAP-XPS13-03", "Dell XPS 13 OLED Core Ultra", "Laptops", "1020.00", "1349.00", 3, 0, "13.4-inch OLED ultrabook with Intel Core Ultra"),
    # Smartphones (4)
    ("PHN-S24U-01", "Galaxy S24 Ultra 256GB", "Smartphones", "880.00", "1199.00", 4, 1, "Titanium frame 5G smartphone with S Pen"),
    ("PHN-IP16-02", "iPhone 16 Pro 256GB", "Smartphones", "860.00", "1099.00", 4, 1, "6.3-inch ProMotion 5G smartphone, 256GB"),
    ("PHN-PX9P-03", "Pixel 9 Pro 128GB", "Smartphones", "680.00", "949.00", 4, 0, "Unlocked 5G smartphone with triple pro camera"),
    ("PHN-OP12-04", "OnePlus 12 256GB", "Smartphones", "560.00", "799.00", 3, 0, "120Hz AMOLED flagship with 80W fast charging"),
    # Tablets (3)
    ("TAB-IPA11-01", "iPad Air 11 M2 128GB", "Tablets", "460.00", "599.00", 4, 0, "11-inch Wi-Fi tablet powered by M2"),
    ("TAB-S9FE-02", "Galaxy Tab S9 FE 128GB", "Tablets", "310.00", "449.00", 4, 0, "10.9-inch IP68 tablet with S Pen included"),
    ("TAB-KNDL-03", "Kindle Paperwhite Signature 32GB", "Tablets", "130.00", "189.00", 5, 0, "Glare-free 7-inch e-reader with wireless charging"),
    # Monitors (3)
    ("MON-U2723-01", "Dell UltraSharp 27 4K USB-C", "Monitors", "420.00", "579.00", 4, 0, "27-inch IPS Black 4K monitor with 90W hub"),
    ("MON-LG32G-02", "LG UltraGear 32 QHD 165Hz", "Monitors", "280.00", "399.00", 3, 0, "32-inch 1ms QHD gaming display"),
    ("MON-PRO27-03", "ASUS ProArt 27 QHD Display", "Monitors", "240.00", "349.00", 3, 0, "Factory-calibrated 100% sRGB creator monitor"),
    # Audio (4)
    ("AUD-XM5-01", "Sony WH-1000XM5 Wireless Headphones", "Audio", "245.00", "349.00", 5, 0, "Over-ear ANC headphones with 30-hour battery"),
    ("AUD-APP2-02", "AirPods Pro 2 USB-C", "Audio", "170.00", "249.00", 6, 0, "Active noise-cancelling earbuds with MagSafe case"),
    ("AUD-QCUL-03", "Bose QuietComfort Ultra Earbuds", "Audio", "195.00", "279.00", 4, 0, "Spatial audio earbuds with custom tune ANC"),
    ("AUD-MV7X-04", "Shure MV7+ Podcast Microphone", "Audio", "185.00", "279.00", 3, 0, "Hybrid USB-C and XLR dynamic vocal microphone"),
    # Networking (3)
    ("NET-AXE75-01", "TP-Link Archer AXE75 Wi-Fi 6E Router", "Networking", "115.00", "169.00", 5, 0, "Tri-band AXE5400 gigabit wireless router"),
    ("NET-U6PR-02", "UniFi U6 Pro Access Point", "Networking", "118.00", "169.00", 4, 0, "Ceiling-mounted dual-band Wi-Fi 6 PoE AP"),
    ("NET-GS308-03", "Netgear 8-Port Managed Gigabit Switch", "Networking", "48.00", "79.00", 6, 0, "Desktop smart managed L2 gigabit switch"),
    # Storage (3)
    ("STR-990P-01", "Samsung 990 Pro 2TB NVMe SSD", "Storage", "125.00", "179.00", 5, 1, "PCIe 4.0 M.2 NVMe internal solid state drive"),
    ("STR-T7S2-02", "Samsung T7 Shield 2TB Portable SSD", "Storage", "115.00", "169.00", 5, 0, "Rugged IP65 USB 3.2 Gen 2 external SSD"),
    ("STR-WDR4-03", "WD Red Plus 4TB NAS Hard Drive", "Storage", "74.00", "109.00", 4, 0, "3.5-inch CMR SATA drive for 24x7 NAS bays"),
    # Peripherals (3)
    ("PER-MX3S-01", "Logitech MX Master 3S Wireless Mouse", "Peripherals", "68.00", "99.00", 8, 0, "Ergonomic 8K DPI mouse with MagSpeed scroll"),
    ("PER-K2PR-02", "Keychron K2 Pro Mechanical Keyboard", "Peripherals", "72.00", "109.00", 6, 0, "75% hot-swappable QMK/VIA wireless keyboard"),
    ("PER-BRIO-03", "Logitech Brio 4K Pro Webcam", "Peripherals", "105.00", "159.00", 4, 0, "Ultra HD 4K HDR business webcam with privacy shutter"),
    # Accessories (3)
    ("ACC-GAN100-01", "Anker Prime 100W GaN Charger", "Accessories", "42.00", "69.00", 10, 0, "Compact 3-port USB-C/A foldable wall charger"),
    ("ACC-TB4C-02", "Cable Matters Thunderbolt 4 Cable 2m", "Accessories", "24.00", "39.00", 12, 0, "40Gbps active USB-C cable with 100W PD"),
    ("ACC-P737-03", "Anker 737 24000mAh Power Bank", "Accessories", "78.00", "119.00", 6, 0, "140W two-way fast-charging portable battery"),
    # Wearables (3)
    ("WRB-AW10-01", "Apple Watch Series 10 46mm GPS", "Wearables", "315.00", "429.00", 4, 0, "Wide-angle OLED smartwatch in jet black aluminum"),
    ("WRB-FR265-02", "Garmin Forerunner 265 AMOLED", "Wearables", "320.00", "449.00", 3, 0, "GPS running smartwatch with training readiness"),
    ("WRB-GW7-03", "Galaxy Watch 7 44mm Bluetooth", "Wearables", "215.00", "319.00", 4, 0, "3nm Wear OS smartwatch with BioActive sensor"),
]


def _ensure_local_dev_db():
    name = str(settings.DATABASES["default"].get("NAME", "")).strip().lower()
    host = name.split("/", 1)[0].rsplit(":", 1)[0]
    if host not in LOCAL_DB_HOSTS:
        raise CommandError(
            f"seed_demo may only run on a local dev database (got host '{host}')."
        )


def _clear_domain_data():
    ProductSerial.objects.all().delete()
    StockTransaction.objects.all().delete()
    StockDocument.objects.all().delete()
    PurchaseOrderItem.objects.all().delete()
    PurchaseOrder.objects.all().delete()
    Product.objects.all().delete()
    Supplier.objects.all().delete()
    Category.objects.all().delete()


def _timestamp(today, local_now, tz, days_ago, hour=11, minute=0):
    target_date = today - timedelta(days=days_ago)
    dt = timezone.make_aware(datetime.combine(target_date, time(hour, minute)), tz)
    if dt > local_now:
        dt = local_now - timedelta(minutes=5)
    return dt


def _backdate_po(po, ts):
    PurchaseOrder.objects.filter(pk=po.pk).update(created_at=ts, updated_at=ts)


def _backdate_doc(doc, ts):
    StockDocument.objects.filter(pk=doc.pk).update(created_at=ts, updated_at=ts)
    StockTransaction.objects.filter(doc_id=doc.pk).update(created_at=ts)
    ProductSerial.objects.filter(in_txn__doc_id=doc.pk).update(
        created_at=ts, updated_at=ts
    )
    ProductSerial.objects.filter(out_txn__doc_id=doc.pk).update(updated_at=ts)


class Command(BaseCommand):
    help = "Seed realistic 30-day electronics inventory data (local dev only)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete existing catalog, purchasing, and stock rows (keeps users) before seeding.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        _ensure_local_dev_db()

        actor = User.objects.filter(role=User.Role.ADMIN, is_active=True).first()
        if actor is None:
            raise CommandError(
                "Create an active admin first with `python manage.py create_admin`."
            )

        if options["reset"]:
            _clear_domain_data()
        elif PurchaseOrder.objects.filter(notes__startswith=SEED_TAG).exists():
            self.stdout.write(
                self.style.WARNING("Demo data already exists; no changes were made.")
            )
            return

        tz = ZoneInfo(settings.BUSINESS_TIME_ZONE)
        local_now = timezone.now().astimezone(tz)
        today = local_now.date()

        categories = {}
        for name, description in CATEGORIES:
            cat, _ = Category.objects.update_or_create(
                name=name, defaults={"description": description}
            )
            categories[name] = cat

        suppliers = {}
        for name, contact, phone, email, address in SUPPLIERS:
            sup, _ = Supplier.objects.update_or_create(
                name=name,
                defaults={
                    "contact_person": contact,
                    "phone": phone,
                    "email": email,
                    "address": address,
                    "is_active": True,
                },
            )
            suppliers[name] = sup

        products = {}
        for sku, name, cat_name, cost, price, reorder, tracked, desc in PRODUCTS:
            prod, _ = Product.objects.get_or_create(
                sku=sku,
                defaults={
                    "name": name,
                    "category": categories[cat_name],
                    "description": desc,
                    "unit_cost": Decimal(cost),
                    "selling_price": Decimal(price),
                    "reorder_level": reorder,
                    "tracks_serial": tracked,
                    "is_active": True,
                },
            )
            products[sku] = prod

        serial_counters = {}
        serial_stock = {}

        def next_serials(sku, count):
            start = serial_counters.get(sku, 0) + 1
            serial_counters[sku] = start + count - 1
            prefix = sku.replace("-", "")
            batch = [f"SN-{prefix}-{i:04d}" for i in range(start, start + count)]
            serial_stock.setdefault(sku, []).extend(batch)
            return batch

        def take_serials(sku, count):
            pool = serial_stock[sku]
            taken = pool[:count]
            del pool[:count]
            return taken

        def make_po(
            supplier_name,
            items_spec,
            order_days_ago,
            expected_offset_days,
            note,
            mark_as_ordered=True,
        ):
            order_date = today - timedelta(days=order_days_ago)
            expected_date = order_date + timedelta(days=expected_offset_days)
            po = create_po(
                actor=actor,
                supplier_id=suppliers[supplier_name].id,
                order_date=order_date,
                expected_date=expected_date,
                notes=f"{SEED_TAG}: {note}",
                lines=[
                    {
                        "product": products[sku],
                        "quantity_ordered": qty,
                        "unit_cost": products[sku].unit_cost,
                    }
                    for sku, qty in items_spec
                ],
            )
            if mark_as_ordered:
                po = mark_ordered(po=po, actor=actor)
            _backdate_po(po, _timestamp(today, local_now, tz, order_days_ago, 9, 30))
            item_map = {item.product.sku: item for item in po.items.select_related("product")}
            return po, item_map

        def do_receive(po, item_map, key, days_ago, hour, qtys):
            lines = []
            for sku, qty in qtys:
                line = {"po_item": item_map[sku], "quantity": qty}
                if products[sku].tracks_serial:
                    line["serials"] = next_serials(sku, qty)
                lines.append(line)
            doc = receive_stock(actor=actor, po=po, request_key=key, lines=lines)
            _backdate_doc(doc, _timestamp(today, local_now, tz, days_ago, hour, 15))
            return doc

        def do_issue(key, days_ago, hour, reason, qtys):
            lines = []
            for sku, qty in qtys:
                line = {"product": products[sku], "quantity": qty}
                if products[sku].tracks_serial:
                    line["serials"] = take_serials(sku, qty)
                lines.append(line)
            doc = issue_stock(
                actor=actor, request_key=key, reason_code=reason, lines=lines
            )
            _backdate_doc(doc, _timestamp(today, local_now, tz, days_ago, hour, 30))
            return doc

        def do_adjust(key, days_ago, hour, note, sku, delta):
            prod = Product.objects.get(pk=products[sku].pk)
            line = {"product": prod, "counted_quantity": prod.quantity_on_hand + delta}
            if prod.tracks_serial:
                line["serials"] = (
                    next_serials(sku, delta) if delta > 0 else take_serials(sku, -delta)
                )
            doc = adjust_stock(actor=actor, request_key=key, note=note, lines=[line])
            _backdate_doc(doc, _timestamp(today, local_now, tz, days_ago, hour, 45))
            return doc

        # --- Day 29..26: Opening stock receipts (PO 1, 2, 3) ---
        po1, po1_items = make_po(
            "Northstar Circuit Co.",
            [("LAP-TP14-01", 8), ("LAP-MBA15-02", 6), ("LAP-XPS13-03", 3), ("MON-U2723-01", 9)],
            order_days_ago=29,
            expected_offset_days=3,
            note="Monthly flagship laptops and 4K monitors",
        )
        do_receive(
            po1, po1_items, "seed2-rcv-01", 29, 11,
            [("LAP-TP14-01", 8), ("LAP-MBA15-02", 6), ("LAP-XPS13-03", 3), ("MON-U2723-01", 9)],
        )

        po2, po2_items = make_po(
            "Redwood Tech Distribution",
            [("PHN-S24U-01", 10), ("PHN-IP16-02", 8), ("PHN-PX9P-03", 9), ("PHN-OP12-04", 3)],
            order_days_ago=28,
            expected_offset_days=3,
            note="5G handset replenishment",
        )
        do_receive(
            po2, po2_items, "seed2-rcv-02", 28, 10,
            [("PHN-S24U-01", 10), ("PHN-IP16-02", 8), ("PHN-PX9P-03", 9), ("PHN-OP12-04", 3)],
        )
        do_issue("seed2-iss-01", 28, 15, "SALE", [("LAP-TP14-01", 1), ("PHN-S24U-01", 1)])

        po3, po3_items = make_po(
            "Ironclad Audio Logistics",
            [("AUD-XM5-01", 12), ("AUD-APP2-02", 16), ("AUD-QCUL-03", 7), ("AUD-MV7X-04", 8)],
            order_days_ago=27,
            expected_offset_days=2,
            note="Core audio line restock",
        )
        do_receive(
            po3, po3_items, "seed2-rcv-03", 27, 11,
            [("AUD-XM5-01", 12), ("AUD-APP2-02", 16), ("AUD-QCUL-03", 7), ("AUD-MV7X-04", 8)],
        )
        do_issue("seed2-iss-02", 27, 16, "SALE", [("AUD-XM5-01", 2), ("MON-U2723-01", 1)])

        po4, po4_items = make_po(
            "Bluepeak Electronics Supply",
            [("NET-AXE75-01", 11), ("NET-U6PR-02", 10), ("NET-GS308-03", 8), ("STR-990P-01", 10), ("STR-T7S2-02", 12)],
            order_days_ago=26,
            expected_offset_days=3,
            note="Networking and NVMe storage stock",
        )
        do_receive(
            po4, po4_items, "seed2-rcv-04", 26, 10,
            [("NET-AXE75-01", 11), ("NET-U6PR-02", 10), ("NET-GS308-03", 8)],
        )
        do_issue("seed2-iss-03", 26, 15, "SALE", [("PHN-IP16-02", 2), ("AUD-APP2-02", 3)])

        # --- Day 25..20: Complete PO4, add Peripherals/Accessories/Tablets/Wearables ---
        do_receive(
            po4, po4_items, "seed2-rcv-05", 25, 11,
            [("STR-990P-01", 10), ("STR-T7S2-02", 12)],
        )
        do_issue("seed2-iss-04", 25, 16, "SALE", [("LAP-MBA15-02", 2), ("NET-AXE75-01", 2)])

        po5, po5_items = make_po(
            "Pacific Rim Peripherals",
            [("PER-MX3S-01", 20), ("PER-K2PR-02", 14), ("PER-BRIO-03", 6), ("ACC-GAN100-01", 28), ("ACC-TB4C-02", 32), ("ACC-P737-03", 15)],
            order_days_ago=24,
            expected_offset_days=3,
            note="Peripherals and GaN charging accessories",
        )
        do_receive(
            po5, po5_items, "seed2-rcv-06", 24, 10,
            [("PER-MX3S-01", 20), ("PER-K2PR-02", 14), ("PER-BRIO-03", 6), ("ACC-GAN100-01", 28), ("ACC-TB4C-02", 32), ("ACC-P737-03", 15)],
        )
        do_issue("seed2-iss-05", 24, 15, "SALE", [("PER-MX3S-01", 3), ("ACC-GAN100-01", 4)])

        po6, po6_items = make_po(
            "Harborview Digital Wholesale",
            [("TAB-IPA11-01", 10), ("TAB-S9FE-02", 9), ("TAB-KNDL-03", 8), ("WRB-AW10-01", 9), ("WRB-FR265-02", 5), ("WRB-GW7-03", 3)],
            order_days_ago=23,
            expected_offset_days=3,
            note="Tablets and smartwatches batch",
        )
        do_receive(
            po6, po6_items, "seed2-rcv-07", 23, 11,
            [("TAB-IPA11-01", 10), ("TAB-S9FE-02", 9), ("TAB-KNDL-03", 8), ("WRB-AW10-01", 9), ("WRB-FR265-02", 5), ("WRB-GW7-03", 3)],
        )

        # Cancelled PO #1 (cancelled before receipt)
        po_can1, _ = make_po(
            "Silverline Components Ltd.",
            [("STR-WDR4-03", 8), ("MON-PRO27-03", 4)],
            order_days_ago=22,
            expected_offset_days=5,
            note="Supplier backorder — cancelled before shipment",
        )
        cancel(po=po_can1, actor=actor)
        _backdate_po(po_can1, _timestamp(today, local_now, tz, 22, 14, 0))
        do_issue("seed2-iss-06", 22, 16, "SALE", [("LAP-XPS13-03", 2), ("PHN-OP12-04", 2), ("ACC-TB4C-02", 5)])

        po7, po7_items = make_po(
            "Vanguard Display Group",
            [("MON-LG32G-02", 5), ("MON-PRO27-03", 2)],
            order_days_ago=21,
            expected_offset_days=3,
            note="Gaming and creator display shipment",
        )
        do_receive(po7, po7_items, "seed2-rcv-08", 21, 10, [("MON-LG32G-02", 5), ("MON-PRO27-03", 2)])
        do_issue("seed2-iss-07", 21, 15, "SALE", [("STR-990P-01", 2), ("PER-K2PR-02", 2)])

        # Adjustment #1 (positive non-serialized)
        do_adjust("seed2-adj-01", 20, 14, "Cycle count: found 2 unrecorded Thunderbolt cables in bin A4", "ACC-TB4C-02", 2)
        do_issue("seed2-iss-08", 20, 16, "SALE", [("TAB-IPA11-01", 2), ("WRB-GW7-03", 2)])

        # --- Day 19..11: Steady daily sales, internal use, cancelled remainder, overdue POs ---
        do_issue("seed2-iss-09", 19, 14, "SALE", [("AUD-QCUL-03", 2), ("PER-BRIO-03", 2), ("ACC-P737-03", 3)])

        # Cancelled PO #2 (partially received, then remainder cancelled)
        po_can2, po_can2_items = make_po(
            "Crestwood Micro Systems",
            [("NET-GS308-03", 6), ("STR-T7S2-02", 6)],
            order_days_ago=18,
            expected_offset_days=4,
            note="Partial delivery received; remainder cancelled due to delay",
        )
        do_receive(po_can2, po_can2_items, "seed2-rcv-09", 17, 11, [("STR-T7S2-02", 4)])
        cancel(po=po_can2, actor=actor)
        _backdate_po(po_can2, _timestamp(today, local_now, tz, 16, 10, 0))
        do_issue("seed2-iss-10", 17, 15, "SALE", [("PHN-S24U-01", 2), ("TAB-KNDL-03", 3)])

        do_issue("seed2-iss-11", 16, 14, "INTERNAL_USE", [("PER-MX3S-01", 2), ("NET-U6PR-02", 1)])
        do_issue("seed2-iss-12", 15, 16, "SALE", [("LAP-XPS13-03", 1), ("MON-PRO27-03", 2), ("WRB-FR265-02", 2)])

        # Overdue PO #1 (PARTIALLY_RECEIVED, expected_date = today - 3)
        po_od_partial, po_od_partial_items = make_po(
            "Summit Silicon Partners",
            [("LAP-MBA15-02", 4), ("STR-990P-01", 6), ("STR-WDR4-03", 5)],
            order_days_ago=14,
            expected_offset_days=11,  # today - 3 (overdue)
            note="Priority replenishment — partial shipment arrived, balance overdue",
        )
        do_issue("seed2-iss-13", 14, 15, "SALE", [("PHN-IP16-02", 2), ("AUD-XM5-01", 2), ("ACC-GAN100-01", 5)])

        do_issue("seed2-iss-14", 13, 14, "DAMAGED_LOST", [("MON-LG32G-02", 1), ("ACC-TB4C-02", 2)])

        # Overdue PO #2 (ORDERED, expected_date = today - 2)
        make_po(
            "Northstar Circuit Co.",
            [("LAP-XPS13-03", 5), ("PHN-OP12-04", 6), ("WRB-GW7-03", 5)],
            order_days_ago=12,
            expected_offset_days=10,  # today - 2 (overdue)
            note="Out-of-stock replenishment — carrier delay",
        )
        do_issue("seed2-iss-15", 12, 16, "SALE", [("PHN-OP12-04", 1), ("WRB-GW7-03", 1), ("AUD-APP2-02", 3)])

        # Adjustment #2 (negative non-serialized -> contributes to 30/90d losses)
        do_adjust("seed2-adj-02", 11, 13, "Cycle count: 2 damaged chargers removed from shelf", "ACC-GAN100-01", -2)
        do_issue("seed2-iss-16", 11, 16, "SALE", [("LAP-TP14-01", 1), ("MON-U2723-01", 2)])

        # --- Day 10..7: Mid-month restock + partial receipt on overdue PO ---
        po8, po8_items = make_po(
            "Redwood Tech Distribution",
            [("PHN-PX9P-03", 6), ("AUD-APP2-02", 8), ("PER-MX3S-01", 10)],
            order_days_ago=10,
            expected_offset_days=2,
            note="Mid-month fast movers restock",
        )
        do_receive(po8, po8_items, "seed2-rcv-10", 9, 11, [("PHN-PX9P-03", 6), ("AUD-APP2-02", 8), ("PER-MX3S-01", 10)])
        do_issue("seed2-iss-17", 9, 16, "SALE", [("NET-GS308-03", 3), ("TAB-S9FE-02", 2)])

        # Partial receipt against Overdue PO #1
        do_receive(po_od_partial, po_od_partial_items, "seed2-rcv-11", 8, 10, [("STR-990P-01", 4)])
        do_issue("seed2-iss-18", 8, 15, "RETURN_TO_SUPPLIER", [("PER-BRIO-03", 1), ("AUD-MV7X-04", 1)])

        do_issue("seed2-iss-19", 7, 14, "SALE", [("LAP-MBA15-02", 2), ("STR-990P-01", 2), ("ACC-P737-03", 2)])

        # --- Day 6..0: Last 7 days (active every day for 7d/30d/90d dashboard charts) ---
        # Non-overdue PARTIALLY_RECEIVED PO (expected_date = today + 4)
        po_partial_ok, po_partial_ok_items = make_po(
            "Pacific Rim Peripherals",
            [("PER-BRIO-03", 6), ("PER-K2PR-02", 8), ("ACC-GAN100-01", 15)],
            order_days_ago=6,
            expected_offset_days=10,  # today + 4
            note="Split shipment — chargers received, peripherals en route",
        )
        do_issue("seed2-iss-20", 6, 15, "SALE", [("PHN-S24U-01", 1), ("TAB-IPA11-01", 1), ("NET-AXE75-01", 2)])
        # Adjustment #3 (serialized negative -> contributes to 7/30/90d losses)
        do_adjust("seed2-adj-03", 6, 16, "Cycle count: 1 serialized NVMe SSD missing during bin audit", "STR-990P-01", -1)

        po9, po9_items = make_po(
            "Bluepeak Electronics Supply",
            [("NET-AXE75-01", 6), ("NET-U6PR-02", 6), ("WRB-AW10-01", 5)],
            order_days_ago=5,
            expected_offset_days=2,
            note="Weekly networking and wearable restock",
        )
        do_receive(po9, po9_items, "seed2-rcv-12", 5, 11, [("NET-AXE75-01", 6), ("NET-U6PR-02", 6), ("WRB-AW10-01", 5)])
        do_issue("seed2-iss-21", 5, 16, "SALE", [("MON-LG32G-02", 2), ("AUD-QCUL-03", 2), ("PER-MX3S-01", 3)])

        do_issue("seed2-iss-22", 4, 14, "SALE", [("PHN-IP16-02", 1), ("TAB-KNDL-03", 2), ("ACC-TB4C-02", 4)])
        do_issue("seed2-iss-23", 4, 16, "DAMAGED_LOST", [("NET-GS308-03", 1)])

        # Non-overdue ORDERED PO (expected_date = today + 5)
        make_po(
            "Vanguard Display Group",
            [("MON-LG32G-02", 6), ("MON-PRO27-03", 5)],
            order_days_ago=3,
            expected_offset_days=8,  # today + 5
            note="Scheduled display restock",
        )
        do_issue("seed2-iss-24", 3, 15, "SALE", [("LAP-TP14-01", 1), ("PHN-PX9P-03", 2), ("STR-T7S2-02", 3)])

        do_receive(po_partial_ok, po_partial_ok_items, "seed2-rcv-13", 2, 10, [("ACC-GAN100-01", 10)])
        do_issue("seed2-iss-25", 2, 15, "SALE", [("AUD-XM5-01", 2), ("WRB-AW10-01", 2), ("WRB-FR265-02", 1)])

        # Adjustment #4 (serialized positive)
        do_adjust("seed2-adj-04", 1, 11, "Cycle count: found 1 unopened serialized ThinkPad in QA cage", "LAP-TP14-01", 1)
        do_issue("seed2-iss-26", 1, 15, "SALE", [("PER-K2PR-02", 2), ("PER-BRIO-03", 1), ("ACC-GAN100-01", 4)])

        # Draft PO #1 & #2
        make_po(
            "Ironclad Audio Logistics",
            [("AUD-QCUL-03", 8), ("AUD-XM5-01", 6)],
            order_days_ago=1,
            expected_offset_days=8,
            note="Draft Q1 audio reorder",
            mark_as_ordered=False,
        )
        make_po(
            "Harborview Digital Wholesale",
            [("TAB-KNDL-03", 10), ("WRB-FR265-02", 6)],
            order_days_ago=0,
            expected_offset_days=10,
            note="Draft wearables and e-reader reorder",
            mark_as_ordered=False,
        )

        # Today (day 0) activity
        po10, po10_items = make_po(
            "Silverline Components Ltd.",
            [("STR-T7S2-02", 5), ("ACC-P737-03", 6)],
            order_days_ago=1,
            expected_offset_days=2,
            note="Same-week storage and power bank delivery",
        )
        do_receive(po10, po10_items, "seed2-rcv-14", 0, 10, [("STR-T7S2-02", 5), ("ACC-P737-03", 6)])
        do_issue("seed2-iss-27", 0, 13, "SALE", [("AUD-APP2-02", 2), ("PER-MX3S-01", 2), ("STR-990P-01", 1)])

        self.stdout.write(
            self.style.SUCCESS(
                f"Demo data seeded: {len(CATEGORIES)} categories, {len(SUPPLIERS)} suppliers, "
                f"{len(PRODUCTS)} products (5 serialized), 30-day history."
            )
        )
