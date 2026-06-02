import sys
import json
import logging
import os
from pathlib import Path
from typing import Any, Dict, List, Optional
from datetime import datetime
import mysql.connector

from dotenv import load_dotenv
load_dotenv()

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

def parse_datetime(value: Optional[str]) -> Optional[str]:
    if not value or not isinstance(value, str):
        return value
    if 'T' not in value:
        return value
    dt_str = value.split("+")[0].split("-07")[0].rstrip("Z")
    try:
        for fmt in ("%Y-%m-%dT%H:%M:%S.%f", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d"):
            try:
                dt = datetime.strptime(dt_str, fmt)
                return dt.strftime("%Y-%m-%d %H:%M:%S")
            except ValueError:
                continue
    except Exception:
        pass
    return value

class SyncStats:
    def __init__(self):
        self.inserted = {}
        self.updated = {}
        self.errors = {}

    def record(self, table: str, affected: int):
        if affected == 1:
            self.inserted[table] = self.inserted.get(table, 0) + 1
        elif affected == 2:
            self.updated[table] = self.updated.get(table, 0) + 1

    def record_error(self, table: str):
        self.errors[table] = self.errors.get(table, 0) + 1

    def print_summary(self):
        logger.info("=" * 60)
        logger.info("KẾT QUẢ ĐỒNG BỘ DỮ LIỆU MỚI")
        all_tables = set(list(self.inserted) + list(self.updated) + list(self.errors))
        for tbl in sorted(all_tables):
            ins = self.inserted.get(tbl, 0)
            upd = self.updated.get(tbl, 0)
            err = self.errors.get(tbl, 0)
            logger.info(f"  {tbl:<20} | Thêm mới: {ins:>4} | Cập nhật: {upd:>4} | Lỗi: {err:>3}")

def upsert(cursor, table: str, data: Dict[str, Any], stats: SyncStats):
    cols = list(data.keys())
    if not cols: return
    placeholders = ", ".join(["%s"] * len(cols))
    col_list = ", ".join(f"`{c}`" for c in cols)
    update_clause = ", ".join(f"`{f}` = VALUES(`{f}`)" for f in cols if f.lower() not in ['id', 'equipmentid', 'scheduleid', 'storageid', 'incidentid', 'checkid', 'requestid', 'logid', 'transactionid', 'token', 'attendanceid'])
    
    if update_clause:
        sql = f"INSERT INTO `{table}` ({col_list}) VALUES ({placeholders}) ON DUPLICATE KEY UPDATE {update_clause}"
    else:
        sql = f"INSERT IGNORE INTO `{table}` ({col_list}) VALUES ({placeholders})"
    
    values = tuple(data[c] for c in cols)
    try:
        cursor.execute(sql, values)
        stats.record(table, cursor.rowcount)
    except Exception as e:
        logger.error(f"[{table}] Lỗi upsert: {e} | Data: {data}")
        stats.record_error(table)

def load_json(filepath: Path) -> List[Dict]:
    try:
        with open(filepath, encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, list) else [data]
    except Exception:
        return []

def main():
    db_config = {
        "host":     os.getenv("DB_HOST", "localhost"),
        "port":     int(os.getenv("DB_PORT", "3306")),
        "user":     os.getenv("DB_USER", "root"),
        "password": os.getenv("DB_PASSWORD", ""),
        "database": os.getenv("DB_NAME", "QuanLyKho"),
        "charset":  "utf8mb4",
    }
    conn = mysql.connector.connect(**db_config)
    cursor = conn.cursor()
    cursor.execute("SET FOREIGN_KEY_CHECKS = 0;")
    stats = SyncStats()
    
    base_dir = Path("./api/data")
    api_dir = Path("./api")
    
    mappings = [
        ("Users", api_dir / "users.json"),
        ("RefreshTokens", base_dir / "refresh_tokens.json"),
        ("Attendances", api_dir / "attendance.json"),
        ("Equipments", base_dir / "equipments.json"),
        ("EquipmentSchedules", base_dir / "equipment_schedules.json"),
        ("EquipmentStorages", base_dir / "equipment_storage.json"),
        ("Incidents", base_dir / "incidents.json"),
        ("InventoryChecks", base_dir / "inventory_checks.json"),
        ("MaintenanceRequests", base_dir / "maintenance_requests.json"),
        ("MaintenanceLogs", base_dir / "maintenance_logs.json"),
        ("StockTransactions", base_dir / "stock_transactions.json")
    ]
    
    for table, filepath in mappings:
        items = load_json(filepath)
        logger.info(f"Đồng bộ {table}: {len(items)} bản ghi...")
        for item in items:
            data = {}
            for k, v in item.items():
                if isinstance(v, str) and 'T' in v and ('+' in v or 'Z' in v):
                    parsed = parse_datetime(v)
                    data[k] = parsed if parsed else v
                else:
                    data[k] = v
            upsert(cursor, table, data, stats)
        conn.commit()
    
    cursor.execute("SET FOREIGN_KEY_CHECKS = 1;")
    conn.commit()
    cursor.close()
    conn.close()
    stats.print_summary()

if __name__ == "__main__":
    main()
