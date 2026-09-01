#!/usr/bin/env python3
"""从教育部官方 PDF/DOCX 目录生成浏览器按需加载的专业代码表。"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from docx import Document
from pypdf import PdfReader


def main() -> None:
    if len(sys.argv) != 4:
        raise SystemExit(
            "用法：python import-education-specialties.py "
            "<普通高等学校本科专业目录.pdf> <职业教育专业目录.docx> <研究生教育学科专业目录.pdf>"
        )

    root = Path(__file__).resolve().parents[2]
    data_dir = root / "assets" / "data"
    undergraduate = parse_undergraduate(Path(sys.argv[1]))
    vocational = parse_vocational(Path(sys.argv[2]))
    graduate = parse_graduate(Path(sys.argv[3]))

    assert_unique(undergraduate, 883, "普通高等学校本科专业")
    assert_unique(vocational, 1518, "职业教育专业")
    assert_unique(graduate, 195, "研究生教育学科专业")

    undergraduate_engineering = [row for row in undergraduate if str(row[0]).startswith("08")]
    undergraduate_other = [row for row in undergraduate if not str(row[0]).startswith("08")]
    vocational_engineering = [row for row in vocational if is_vocational_engineering_code(str(row[0]))]
    vocational_other = [row for row in vocational if not is_vocational_engineering_code(str(row[0]))]

    write_module(
        data_dir / "undergraduate-majors.js",
        "UNDERGRADUATE_MAJOR_ROWS",
        undergraduate_other,
        "教育部《普通高等学校本科专业目录（2026年）》",
    )
    write_module(
        data_dir / "undergraduate-majors-engineering.js",
        "UNDERGRADUATE_ENGINEERING_MAJOR_ROWS",
        undergraduate_engineering,
        "教育部《普通高等学校本科专业目录（2026年）》工学门类",
    )
    write_module(
        data_dir / "vocational-majors.js",
        "VOCATIONAL_MAJOR_ROWS",
        vocational_other,
        "教育部《职业教育专业目录（2021年）》（2026年7月更新）",
    )
    write_module(
        data_dir / "vocational-majors-engineering.js",
        "VOCATIONAL_ENGINEERING_MAJOR_ROWS",
        vocational_engineering,
        "教育部《职业教育专业目录（2021年）》（2026年7月更新）工科专业大类",
    )
    write_module(
        data_dir / "graduate-disciplines.js",
        "GRADUATE_DISCIPLINE_ROWS",
        graduate,
        "国务院学位委员会、教育部《研究生教育学科专业目录（2022年）》及现行名称",
    )
    print(
        f"已生成：本科 {len(undergraduate)} 条（工学 {len(undergraduate_engineering)} 条），"
        f"职业教育 {len(vocational)} 条（工科 {len(vocational_engineering)} 条），"
        f"研究生 {len(graduate)} 条"
    )


def parse_undergraduate(path: Path) -> list[list[object]]:
    reader = PdfReader(path)
    lines = [
        line.strip()
        for page in reader.pages
        for line in (page.extract_text(extraction_mode="layout") or "").splitlines()
    ]
    disciplines: dict[str, str] = {}
    classes: dict[str, str] = {}
    rows: list[list[object]] = []

    for line in lines:
        discipline = re.match(r"^(0[1-9]|1[0-4])\s+学科门类[：:]\s*(.+)$", line)
        if discipline:
            disciplines[discipline.group(1)] = discipline.group(2).strip()
            continue
        major_class = re.match(r"^(\d{4})\s+(.+类)$", line)
        if major_class:
            classes[major_class.group(1)] = major_class.group(2).strip()
            continue
        major = re.match(r"^(\d{6,7}(?:TK|T|K)?)\s+(.+)$", line)
        if not major:
            continue
        code = major.group(1)
        name = re.split(r"（注|\(注", major.group(2), maxsplit=1)[0].strip()
        rows.append([code, name, disciplines[code[:2]], classes.get(code[:4], "")])
    return rows


def parse_vocational(path: Path) -> list[list[object]]:
    document = Document(path)
    levels = ["中等职业教育", "高等职业教育专科", "高等职业教育本科"]
    rows: list[list[object]] = []

    for table, level in zip(document.tables, levels, strict=True):
        category_name = ""
        class_name = ""
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells]
            if len(cells) < 3:
                continue
            category = re.fullmatch(r"(\d{2})(.+大类)", cells[0])
            if cells[0] == cells[1] == cells[2] and category:
                category_name = category.group(2)
                class_name = ""
                continue
            major_class = re.fullmatch(r"(\d{4})(.+类)", cells[0])
            if cells[0] == cells[1] == cells[2] and major_class:
                class_name = major_class.group(2)
                continue
            if re.fullmatch(r"\d{6}[A-Z]?", cells[1]):
                rows.append([cells[1], cells[2], level, category_name, class_name])
    return rows


def parse_graduate(path: Path) -> list[list[object]]:
    reader = PdfReader(path)
    lines = [
        re.sub(r"\s+", " ", line).strip()
        for page in reader.pages
        for line in (page.extract_text() or "").splitlines()
    ]
    discipline_name = ""
    rows: list[list[object]] = []

    for line in lines:
        item = re.match(r"^(\d{2}|S?\d{4})\s+(.+)$", line)
        if not item:
            continue
        code = item.group(1)
        raw_name = re.split(r"（", item.group(2), maxsplit=1)[0].strip()
        masters_only = raw_name.endswith("*")
        name = raw_name.removesuffix("*").strip()
        if len(code) == 2:
            discipline_name = name
            kind = "学科门类"
        else:
            kind = "专业学位类别" if int(code[-2:]) >= 51 else "一级学科"
        rows.append([code, name, discipline_name, kind, masters_only])
    return rows


def assert_unique(rows: list[list[object]], expected: int, label: str) -> None:
    if len(rows) != expected:
        raise ValueError(f"{label}记录数应为 {expected}，实际为 {len(rows)}")
    codes = [str(row[0]) for row in rows]
    if len(set(codes)) != len(codes):
        raise ValueError(f"{label}代码存在重复")


def is_vocational_engineering_code(code: str) -> bool:
    category = int(code[:2])
    return 22 <= category <= 31 or 42 <= category <= 51 or 62 <= category <= 71


def write_module(path: Path, export_name: str, rows: list[list[object]], source: str) -> None:
    payload = json.dumps(rows, ensure_ascii=False, separators=(",", ":"))
    path.write_text(
        "// @ts-nocheck\n"
        "// 本文件由 development/scripts/import-education-specialties.py 生成；不要手工编辑。\n"
        f"// 数据来源：{source}\n"
        f"export const {export_name} = {payload};\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
