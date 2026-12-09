"""Additional current UI checks on the isolated page owned by check_studio_020.

This module never starts an engine or browser. UI2 owns the production assets;
QA owns these interactions. The caller must supply its disposable workspace.
"""
from __future__ import annotations

from pathlib import Path
import re
import urllib.parse

PET_CONTROLS = {key: f'[data-cathorizon-pet-control="{key}"]' for key in
                ("enabled", "duo", "glow", "primary", "secondary", "position", "scale")}
PET_VISIBLE = '.gb-dog-pet-stage[data-cathorizon-pet]:visible, .ch-pr-mascot-dock [data-cathorizon-pet]:visible'


def run_current_controls(page, client, origin, screenshots_dir, screenshots, record, save_shot, workspace: Path):
    def state():
        code, _, body = client.json_req("/_larpcode/studio/state")
        if code != 200 or not isinstance(body, dict):
            raise AssertionError("Current UI state endpoint failed")
        return body.get("state", body)

    original = state()
    original_mascot = original["mascot"]
    original_prompt = original["promptEnhancer"]

    def wait_state(section, expected):
        page.wait_for_function("""async ({section, expected}) => {
          const response = await fetch('/_larpcode/studio/state', {cache:'no-store'});
          const body = await response.json(); const state = body.state ?? body;
          return response.ok && Object.entries(expected).every(([key,value]) => state[section]?.[key] === value);
        }""", arg={"section": section, "expected": expected}, timeout=15000)

    def studio(tab):
        # Closing Studio hides the retained node. Reload creates a different node.
        if not page.locator(".ch-st-modal:visible").count():
            page.locator("#chStudioTrigger").click()
        dialog = page.locator(".ch-st-modal:visible")
        dialog.wait_for(state="visible")
        dialog.get_by_role("tab", name=tab).click()
        return page.locator(".ch-st-modal:visible")

    def appearance():
        return studio(re.compile(r"^Apar[eê]ncia$|^Appearance$", re.I))

    def close_studio():
        page.locator(".ch-st-modal:visible").get_by_role("button", name=re.compile(r"^Fechar Studio$|^Close Studio$", re.I)).click()
        page.locator(".ch-st-modal").wait_for(state="hidden")

    def pet_change(key, value):
        control = appearance().locator(PET_CONTROLS[key])
        if isinstance(value, bool):
            control.set_checked(value)
        elif key == "scale":
            # Exercise a range input with keyboard; HTML range does not support fill().
            control.press("End")
        else:
            control.select_option(value)
        wait_state("mascot", {key: value})

    def pet_sample():
        return page.locator(PET_VISIBLE).first.evaluate("""node => ({
          kind:node.dataset.cathorizonPet, mode:node.dataset.petMode ?? null,
          transform:node.querySelector('.gb-dog-pet-walker')?.style.transform ?? null,
          svg:node.querySelector('svg')?.innerHTML ?? null,
          visible:!!(node.offsetWidth && node.offsetHeight)
        })""")

    try:
        if page.locator(".ch-st-modal:visible").count():
            close_studio()
        if not page.locator('[data-component="composer"]:visible').count():
            workspace.mkdir(parents=True, exist_ok=True)
            query = urllib.parse.urlencode({"location[directory]": str(workspace)})
            code, _, _ = client.json_req("/api/location?" + query)
            if code != 200:
                raise AssertionError("Disposable UI workspace could not be resolved")
            page.goto(origin + "/", wait_until="domcontentloaded")
            page.get_by_role("button", name=re.compile(r"^(Nova sess[aã]o|New session)$", re.I)).first.click()
        page.locator('[data-component="composer"]:visible').first.wait_for(state="visible", timeout=30000)

        counts = {name: appearance().locator(selector).count() for name, selector in PET_CONTROLS.items()}
        record("ui_current_pet_controls_present", all(count == 1 for count in counts.values()),
               {"owner": "auxiliar 2", "route": "/_larpcode/studio/state", "selectors": PET_CONTROLS, "counts": counts})
        pet_change("duo", False)
        pet_change("primary", "dog")
        pet_change("position", "left")
        pet_change("scale", 1.5)
        pet_change("glow", False)
        pet_change("enabled", True)
        close_studio()
        page.locator(PET_VISIBLE).first.wait_for(state="visible")
        dog = pet_sample()
        record("ui_current_dog_visible", dog["kind"] == "dog" and dog["visible"],
               {"kind": dog["kind"], "mode": dog["mode"], "visible": dog["visible"]})
        save_shot(page, screenshots_dir, "09-current-dog.png", screenshots)

        # Type a neutral draft and observe the real walker. Never submit the draft.
        editor = page.locator('[data-component="composer"]:visible').first.locator('[contenteditable="true"]:visible, textarea:visible').first
        previous_draft = editor.inner_text() if editor.get_attribute("contenteditable") == "true" else editor.input_value()
        before_motion = dog["transform"]
        try:
            editor.press_sequentially(" QA pet motion fixture", delay=40)
            page.wait_for_function("""previous => {
              const node = document.querySelector('.gb-dog-pet-stage[data-cathorizon-pet="dog"]');
              return node?.dataset.petMode === 'walking' &&
                node.querySelector('.gb-dog-pet-walker')?.style.transform !== previous;
            }""", arg=before_motion, timeout=5000)
            walking = pet_sample()
            record("ui_current_dog_walks_while_typing", walking["mode"] == "walking" and walking["transform"] != before_motion,
                   {"mode": walking["mode"], "before": before_motion, "after": walking["transform"]})
            save_shot(page, screenshots_dir, "10-current-dog-walking.png", screenshots)
        finally:
            editor.fill(previous_draft)

        page.reload(wait_until="domcontentloaded")
        wait_state("mascot", {"enabled": True, "primary": "dog", "position": "left", "scale": 1.5, "glow": False})
        page.locator(PET_VISIBLE).first.wait_for(state="visible")
        record("ui_current_dog_persists_after_reload", pet_sample()["kind"] == "dog", {"route": "/_larpcode/studio/state"})
        pet_change("primary", "cat")
        close_studio()
        page.wait_for_function("() => document.querySelector('.gb-dog-pet-stage')?.dataset.cathorizonPet === 'cat'")
        cat = pet_sample()
        record("ui_current_cat_replaces_dog", cat["kind"] == "cat" and cat["svg"] != dog["svg"], {"kind": cat["kind"], "different_sprite": cat["svg"] != dog["svg"]})
        save_shot(page, screenshots_dir, "11-current-cat.png", screenshots)

        pet_change("duo", True)
        pet_change("secondary", "dog")
        close_studio()
        page.locator('.ch-pr-mascot-dock [data-cathorizon-pet="cat"]:visible').wait_for(state="visible")
        page.locator('.ch-pr-mascot-dock [data-cathorizon-pet="dog"]:visible').wait_for(state="visible")
        record("ui_current_cat_dog_duo", page.locator(PET_VISIBLE).count() == 2)
        save_shot(page, screenshots_dir, "12-current-duo.png", screenshots)
        pet_change("enabled", False)
        close_studio()
        page.wait_for_function("""() => [...document.querySelectorAll('.gb-dog-pet-stage, .ch-pr-mascot-dock')]
          .every(node => getComputedStyle(node).display === 'none' || !node.offsetWidth || !node.offsetHeight)""")
        record("ui_current_studio_close_hides_retained_dialog", not page.locator(".ch-st-modal").is_visible())
        page.reload(wait_until="domcontentloaded")
        wait_state("mascot", {"enabled": False, "primary": "cat", "secondary": "dog", "duo": True})
        page.wait_for_function("() => !!window.__CATHORIZON_STUDIO__ && !window.__CATHORIZON_STUDIO__.getState().mascot.enabled")
        record("ui_current_pet_off_persists_after_reload", page.locator(PET_VISIBLE).count() == 0)
        save_shot(page, screenshots_dir, "13-current-pets-off.png", screenshots)

        system = studio(re.compile(r"^Sistema|^System", re.I))
        card = system.locator("section.ch-st-card").filter(has=page.get_by_role("heading", name="Aprimoramento de prompts", exact=True))
        card.wait_for(state="visible")
        mode = card.get_by_label("Modo de aprimoramento", exact=True)
        mode.select_option("surgical")
        wait_state("promptEnhancer", {"mode": "surgical"})
        card.get_by_label("Aprimorar ao enviar", exact=True).check()
        wait_state("promptEnhancer", {"mode": "surgical", "enabled": True})
        # This explicit bypass uses only the local preview route.
        preview_text = "#raw Explique o propósito de um teste local sem editar arquivos."
        card.get_by_label("Texto para prévia", exact=True).fill(preview_text)
        card.get_by_role("button", name="Ver prévia", exact=True).click()
        result = card.locator('pre[aria-live="polite"]')
        result.wait_for(state="visible")
        record("ui_current_prompt_enhancer_clicked_and_previewed", result.inner_text() == preview_text,
               {"settings_route": "/_larpcode/studio/state", "preview_route": "/_larpcode/studio/prompts/preview", "bypass": "#raw"})
        save_shot(page, screenshots_dir, "14-current-prompt-preview.png", screenshots)
        page.reload(wait_until="domcontentloaded")
        system = studio(re.compile(r"^Sistema|^System", re.I))
        card = system.locator("section.ch-st-card").filter(has=page.get_by_role("heading", name="Aprimoramento de prompts", exact=True))
        record("ui_current_prompt_controls_persist_after_reload", card.get_by_label("Aprimorar ao enviar", exact=True).is_checked() and
               card.get_by_label("Modo de aprimoramento", exact=True).input_value() == "surgical")
        close_studio()
    finally:
        # These are the caller's disposable preferences. Preserve unrelated fields.
        client.json_req("/_larpcode/studio/state", method="POST", data={"mascot": original_mascot, "promptEnhancer": original_prompt})
