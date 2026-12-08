"""SummarEase walkthrough + screenshots with an invented, readable handbook. Run from the SummarEase folder:
python se_rec.py <frames_dir> <shots_dir>"""
import os
import sys
import tempfile
import time
from pathlib import Path

os.environ["QT_SCALE_FACTOR"] = "1.5"
os.environ["CLASSIFILE_OCR"] = "off"
sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, os.getcwd())

import pymupdf
from PySide6.QtCore import Qt, QUrl
from PySide6.QtTest import QTest
from PySide6.QtWidgets import QApplication

from qtrec import Rec

SECTIONS = [
    ("Welcome to the garden", [
        "This handbook explains how the shared garden on Maple Street works for new members.",
        "Every member looks after one raised bed and shares the tools in the shed.",
        "Members meet on the first Saturday of each month to plan planting and repairs.",
    ]),
    ("Choosing what to grow", [
        "Beds that get morning sun suit lettuce, spinach and peas in the cooler months.",
        "Tomatoes, beans and squash need at least six hours of direct sun each day.",
        "Rotating crops between beds every year keeps the soil healthy and reduces pests.",
        "Herbs such as basil and mint grow well in the small pots beside the gate.",
    ]),
    ("Watering and soil", [
        "Water early in the morning so the leaves dry before the afternoon heat.",
        "A thick layer of mulch keeps moisture in the soil and stops weeds from spreading.",
        "The compost bins accept fruit, vegetable scraps and dry leaves, but never meat or oil.",
        "Turn the compost every two weeks so it breaks down evenly.",
    ]),
    ("Sharing tools and space", [
        "Return every tool to its hook in the shed and clean off the soil after use.",
        "Book the wheelbarrow and the long hose on the board by the door.",
        "Paths between the beds must stay clear so everyone can move around safely.",
    ]),
    ("Harvest and the produce table", [
        "Pick vegetables when they are ready, because overgrown plants stop producing.",
        "Extra produce goes on the shared table at the entrance for any member to take.",
        "At the end of the season each member clears their bed and adds fresh compost.",
    ]),
]


def make_pdf(path):
    d = pymupdf.open()
    p = d.new_page()
    y = 90
    p.insert_text((72, y), "Community Garden Handbook", fontsize=24, fontname="hebo")
    y += 40
    for heading, paras in SECTIONS:
        if y > 560:
            p, y = d.new_page(), 90
        p.insert_text((72, y), heading, fontsize=16, fontname="hebo")
        y += 26
        for para in paras:
            rect = pymupdf.Rect(72, y, 523, y + 60)
            p.insert_textbox(rect, para, fontsize=11, fontname="helv", lineheight=1.4)
            y += 38
        y += 14
    d.save(path)


def main(frames, shots):
    from PySide6.QtCore import QSettings
    from summarease.app import MainWindow
    app = QApplication([])
    app.setStyle("Fusion")
    shots = Path(shots)
    shots.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp())
    doc = tmp / "Community garden handbook.pdf"
    make_pdf(doc)
    # a throwaway settings file: dark theme, the AI brief on, the owner's own settings untouched
    settings = QSettings(str(tmp / "SummarEase.ini"), QSettings.IniFormat)
    for k, v in {"theme": "dark", "brief": True, "extracted": False, "brief_style": "casual"}.items():
        settings.setValue(k, v)

    w = MainWindow(settings=settings)
    w.setAttribute(Qt.WA_DontShowOnScreen)
    w.resize(1280, 720)
    w.show()
    r = Rec(w, frames)

    def snap(n):
        w.grab().toImage().scaled(1280, 720, Qt.KeepAspectRatio, Qt.SmoothTransformation).save(str(shots / f"{n}.jpg"), "JPG", 84)

    calmed = set()

    def calm():
        """The local model takes every core while it writes: at idle priority it still writes, and the window keeps
        drawing frames for the recording."""
        proc = w.engine.proc
        if proc is not None and proc.pid and proc.pid not in calmed:
            import ctypes
            k = ctypes.windll.kernel32
            h = k.OpenProcess(0x0200 | 0x0400, False, proc.pid)
            if h:
                k.SetPriorityClass(h, 0x40)     # IDLE_PRIORITY_CLASS
                k.CloseHandle(h)
                calmed.add(proc.pid)

    def until(done, limit=900):
        end = time.monotonic() + limit
        while not done():
            calm()
            if time.monotonic() > end:
                raise TimeoutError("SummarEase did not finish in time")
            QTest.qWait(50)

    settled = lambda: w.read_job is None and w.page_job is None and w.sum_job is None
    writing = lambda: bool(w.summary and w.summary.brief_text)
    written = lambda: settled() and w.brief_rid is None and not w._streaming()

    def brief(caption, stream=2.6, after=1.6):
        """Off the record until the brief's first words, then its writing, then the rest off the record."""
        r.hold(lambda: until(lambda: writing() or written()))
        calm()
        if caption:
            r.mark(caption)
        r.wait(stream)
        r.hold(lambda: until(written))
        r.wait(after)

    r.start()
    r.mark("Open a document, paste text or drop in a photo")
    r.wait(1.0)
    r.hold(lambda: (w.open_file(doc), until(settled)))
    r.mark("Key points: every line copied from the document and linked to its page")
    r.wait(1.6)
    brief("An AI brief, written offline only from the document's own lines", 2.4, 1.2)
    snap(1)                                      # key points under their AI brief
    lines = list(getattr(w.summary, "lines", []))
    print("summary lines:", len(lines))
    if lines:
        r.mark("Following a line's link shows its place in the original")
        w.follow(QUrl(f"#l{lines[-1].id}"), "summary")   # what a click on a line's page link runs
        r.wait(2.0)
        snap(2)
    r.mark("Detailed: more of the document, at the level you choose")
    w.level.setCurrentIndex(["brief", "key", "detailed", "comprehensive"].index("detailed"))
    r.wait(0.8)
    QTest.mouseClick(w.summarize_button, Qt.LeftButton)
    brief(None, 1.4, 0.8)
    r.mark("Exam: every point as revision notes, close to the document's wording")
    w.set_brief_style("exam")
    r.wait(0.8)
    QTest.mouseClick(w.summarize_button, Qt.LeftButton)
    brief(None, 1.2, 1.4)
    sbar = w.summary_view.verticalScrollBar()
    if sbar.maximum():
        r.scroll(sbar, sbar.maximum() // 2, 1.2)
    snap(3)
    r.mark("Export to PDF or Word; an export never overwrites a file")
    w.export_to(str(tmp / "Community garden handbook - Detailed summary.pdf"))   # checked in a worker, then saved
    r.wait(1.8)
    snap(4)
    r.done()
    w.close()


if __name__ == "__main__":
    main(*sys.argv[1:3])
