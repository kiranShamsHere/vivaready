"""Capture README screenshots. The AI is mocked with sample data, so no Gemini quota is used."""
import json, os
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE_URL", "https://vivaready-six.vercel.app")
Q = "What is a deadlock, and which four conditions cause it?"
REPLIES = {
    "start": {"greeting": "Welcome to your viva.", "question": Q, "topic": "Deadlocks"},
    "answer": {"score": 7, "right": "Clear definition.", "missed": "Circular wait.", "tip": "Name all four conditions.",
               "nextQuestion": "How is a process different from a thread?", "topic": "Processes"},
    "report": {"overallScore": 7, "summary": "A steady viva with a good grasp of the basics.",
               "strongTopics": ["Processes"], "weakTopics": ["Deadlocks"],
               "revisions": ["Four deadlock conditions", "Banker's algorithm", "Give one example each"]},
}

def mock(route):
    action = json.loads(route.request.post_data or "{}").get("action")
    route.fulfill(json=REPLIES.get(action, {}))

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 800}, service_workers="block", reduced_motion="reduce")
    page.route("**/api/examiner", mock)
    if os.environ.get("FONT_CSS"):
        page.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(path=os.environ["FONT_CSS"], content_type="text/css"))

    def shot(name):
        page.mouse.move(0, 0)
        page.wait_for_timeout(1500)
        page.screenshot(path=f"docs/{name}.png")

    page.goto(f"{BASE}/home"); shot("home")
    page.goto(f"{BASE}/practice")
    page.get_by_role("button", name="Practice Hints").click(); shot("setup")
    page.get_by_role("button", name="Subject").click()
    page.locator("input[aria-label=Subject]").fill("Operating Systems")
    page.get_by_role("button", name="Style and language").click()
    page.get_by_role("button", name="Start viva").click()
    page.wait_for_selector(".stage"); shot("viva")
    page.get_by_label("Your answer").fill("A deadlock is when processes wait on each other forever.")
    page.get_by_role("button", name="Send answer").click()
    page.wait_for_timeout(800)
    page.get_by_role("button", name="End viva").click()
    page.get_by_text("Your answers").wait_for(); shot("results")
    browser.close()
