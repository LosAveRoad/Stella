"""
Diagnostic: Determine Stella model's default facing direction.
1. Load the page
2. Take a screenshot at rest (rotation.y = 0)
3. Force rotation.y = PI and take another screenshot
4. This reveals which way the model faces at rotation 0
"""
from playwright.sync_api import sync_playwright
import time

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 800, "height": 600})

    page.goto('http://localhost:5173/')
    page.wait_for_load_state('networkidle')
    time.sleep(3)  # Wait for 3D scene and model to load

    # Screenshot 1: Default state (rotation.y = 0)
    page.screenshot(path='/tmp/stella_rot0.png')
    print("Screenshot 1 saved: /tmp/stella_rot0.png (rotation.y = 0)")

    # Inject JS to force the outer group rotation to PI and take screenshot
    # We need to find the Stella group and force rotation
    page.evaluate("""
        () => {
            // Find all groups in the scene and force the stella group rotation
            const canvas = document.querySelector('canvas');
            if (!canvas) return 'no canvas';

            // Access the THREE.js scene through React internals
            // Instead, let's add a debug arrow to the scene
            return 'canvas found';
        }
    """)

    # Screenshot 2: Use the test page which shows the model without any rotation
    page.goto('http://localhost:5173/test')
    page.wait_for_load_state('networkidle')
    time.sleep(3)
    page.screenshot(path='/tmp/stella_test.png')
    print("Screenshot 2 saved: /tmp/stella_test.png (test page, no rotation)")

    # Also try: get the actual scene rotation values from the main page
    page.goto('http://localhost:5173/')
    page.wait_for_load_state('networkidle')
    time.sleep(3)

    # Inject diagnostic: log rotation when move happens
    result = page.evaluate("""
        () => {
            // Find the renderer's fiber to access the THREE scene
            const canvas = document.querySelector('canvas');
            const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');

            // Walk through scene graph to find stella-related groups
            // We'll access __reactFiber to get the R3F store
            const key = Object.keys(canvas).find(k => k.startsWith('__reactFiber'));
            if (!key) return 'no react fiber';

            return 'fiber found, canvas ready';
        }
    """)
    print(f"Diag: {result}")

    browser.close()
    print("\nDone. Check the screenshots to determine model facing.")
