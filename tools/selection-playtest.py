"""Targeted UI regression test. Requires Python Playwright (not a game dependency).
Run against npm start: python3 tools/selection-playtest.py --url http://127.0.0.1:5180
GPU job: python3 tools/selection-playtest.py --gpu --serve dist --out "$OUT"
"""
import argparse
import json
import os
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:5181')
parser.add_argument('--gpu', action='store_true')
parser.add_argument('--serve')
parser.add_argument('--out', default=os.environ.get('OUT', 'selection-playtest'))
a = parser.parse_args()
out = Path(a.out)
out.mkdir(parents=True, exist_ok=True)
server = subprocess.Popen(['python3', '-m', 'http.server', '5181', '--directory', a.serve], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) if a.serve else None
checks = []
errors = []
def check(name, result, detail=''):
    checks.append(dict(name=name, passed=bool(result), detail=detail))
    assert result, f'{name}: {detail}'

try:
    with sync_playwright() as p:
        args = ['--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog']
        args += ['--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface', '--enable-gpu'] if a.gpu else ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl']
        b = p.chromium.launch(headless=True, args=args)
        page = b.new_page(viewport=dict(width=1440, height=900))
        page.set_default_timeout(120000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.goto(a.url + '/?quality=' + ('high' if a.gpu else 'low'))
        page.wait_for_function('!!window.game')
        check('boot', not errors, str(errors))
        check('single-player title', page.locator('#menu .menu-choice').all_text_contents() == ['1 player', 'Demo', 'Controls'])
        page.get_by_role('button', name='1 player', exact=True).click()
        page.wait_for_function('window.game.previews.entries.length === 8 && window.game.previews.entries.every(e => !e.dirty)')
        check('eight complete portraits', page.locator('[data-preview]').count() == 8)
        page.screenshot(path=str(out / 'selection-screen.png'))
        before = page.evaluate('game.previews.entries.map(e => ({id:e.id,angle:e.angle,pixels:e.canvas.toDataURL()}))')
        page.wait_for_timeout(800)
        after = page.evaluate('game.previews.entries.map(e => ({id:e.id,angle:e.angle,pixels:e.canvas.toDataURL()}))')
        historical = ['teresa', 'joan', 'pio', 'patrick', 'francis']
        check('historical previews remain static', all(x['pixels'] == y['pixels'] for x,y in zip(before,after) if x['id'] in historical))
        check('fictional and angelic turntables move', all(x['angle'] != y['angle'] for x,y in zip(before,after) if x['id'] not in historical))
        page.emulate_media(reduced_motion='reduce')
        page.wait_for_timeout(150)
        x = page.evaluate('game.previews.entries.map(e => e.angle)')
        page.wait_for_timeout(150)
        check('reduced-motion freezes all', x == page.evaluate('game.previews.entries.map(e => e.angle)'))
        page.emulate_media(reduced_motion='no-preference')
        # The title click can leave the pointer over Francis in the new layout.
        # Establish the starting tile explicitly before checking a relative key move.
        page.locator('#menu .menu-choice').nth(0).click()
        page.mouse.move(10, 10)
        page.keyboard.press('ArrowRight')
        actual = page.locator('.fighter-detail h3').text_content()
        check('keyboard navigation updates dossier', actual == 'Mother Teresa', actual)
        page.keyboard.press('Escape')
        check('back to title', page.get_by_role('button', name='1 player', exact=True).count() == 1)
        ids = ['tolliver','teresa','joan','michael','pio','patrick','francis','skarn']
        for i, id in enumerate(ids):
            page.get_by_role('button', name='1 player', exact=True).click()
            page.locator('#menu .menu-choice').nth(i).click()
            check(id + ' dossier', bool(page.locator('.fighter-detail .bio').text_content()))
            page.locator('[data-action=continue]').click()
            pair = page.evaluate('[game.player,game.opponent]')
            check(id + ' distinct CPU draw', pair[0] == id and pair[1] != id and pair[1] in ids, str(pair))
            page.keyboard.press('Escape')
            page.locator('[data-action=back]').click()
        # Start a real Skarn-versus-Francis fight, including the wolf on CPU's side.
        page.get_by_role('button', name='1 player', exact=True).click()
        page.locator('#menu .menu-choice').nth(7).click()
        page.evaluate("() => {const r=Math.random; Math.random=()=>0.999; document.querySelector('[data-action=continue]').click(); Math.random=r;}")
        page.locator('#menu .menu-choice').nth(1).click()
        page.wait_for_function("game.mode==='fight' && !game.paused && game.match.phase==='fight'")
        check('Skarn P1 / Francis CPU / abbey stage', page.evaluate("game.match.fighters[0].id==='skarn' && game.match.fighters[1].id==='francis' && game.ais[0]===null && !!game.ais[1] && game.view.stage.id==='abbey' && game.view.wolf.owner===1"))
        check('HUD identities', page.locator('#hud .left b').text_content() == 'SKARN' and page.locator('#hud .right b').text_content() == 'SAINT FRANCIS (computer)')
        x = page.evaluate('game.match.fighters[0].x')
        page.keyboard.down('a'); page.wait_for_timeout(650); page.keyboard.up('a')
        check('P1 movement', page.evaluate('game.match.fighters[0].x') < x)
        page.keyboard.press('h'); page.wait_for_timeout(350)
        page.screenshot(path=str(out / 'match-screen.png'))
        page.keyboard.press('Escape')
        frozen = page.evaluate('game.match.step')
        page.wait_for_timeout(300)
        check('pause freezes simulation', page.evaluate('game.match.step') == frozen)
        page.get_by_role('button', name='Restart match', exact=True).click()
        page.wait_for_function("game.mode==='fight' && !game.paused")
        check('restart keeps matchup', page.evaluate("game.match.fighters.map(f=>f.id).join(',')==='skarn,francis' && game.match.round===1 && game.match.fighters.every(f=>f.wins===0)"))
        # Exercise actual result/menu path quickly, not a fabricated replacement screen.
        page.evaluate("() => {game.match.phase='matchEnd'; game.match.matchWinner=1; game.match.roundWinner=1; game.match.phaseT=60; game.match.fighters[1].wins=2; game.tick();}")
        page.wait_for_function("document.querySelector('#call').textContent.includes('SAINT FRANCIS')")
        check('result labels winner', 'wins the match' in page.locator('#call').text_content())
        page.get_by_role('button', name='Rematch', exact=True).click()
        page.wait_for_function("game.mode==='fight' && !game.paused")
        check('rematch keeps pairing and restores health', page.evaluate("game.match.fighters.map(f=>f.id).join(',')==='skarn,francis' && game.match.fighters.every(f=>f.wins===0 && f.hp===1000)"))
        page.keyboard.press('Escape'); page.get_by_role('button', name='Main menu', exact=True).click()
        page.get_by_role('button', name='1 player', exact=True).click()
        page.locator('#menu .menu-choice').nth(1).click()
        # Teresa -> Patrick: eligible index 4 in [Tolliver, Joan, Michael, Pio, Patrick, Francis, Skarn].
        page.evaluate("() => {const r=Math.random; Math.random=()=>4.5/7; document.querySelector('[data-action=continue]').click(); Math.random=r;}")
        page.locator('#menu .menu-choice').nth(1).click()
        page.wait_for_function("game.mode==='fight' && !game.paused && game.match.phase==='fight'")
        check('saint-vs-saint stage and HUD', page.evaluate("game.view.stage.id==='calcutta' && game.match.fighters.map(f=>f.id).join(',')==='teresa,patrick'"))
        page.evaluate("""async () => {
          const {stepMatch} = await import('/src/sim/match.js');
          const {SP} = await import('/src/sim/input.js');
          const m=game.match; m.phase='fight'; m.stop=0; m.shots=[];
          m.fighters.forEach((f,i)=>Object.assign(f,{x:150+i*340,y:0,state:'idle',move:null,t:0,held:0,buffered:null,hp:800}));
          for(let i=0;i<19;i++){stepMatch(m,i===0?[SP,SP]:[0,0]);game.view.step(m);}
          game.paused=true;
        }""")
        check('two simultaneous projectiles render independently', page.evaluate("game.match.shots.length===2 && game.view.effects.shots.every(s=>s.now?.group.visible)"))
        page.screenshot(path=str(out / 'dual-projectiles.png'))
        page.evaluate('game.paused=false')
        page.keyboard.press('Escape'); page.get_by_role('button', name='Main menu', exact=True).click()
        page.get_by_role('button', name='Controls', exact=True).click()
        check('controls identify CPU and alternate keys', 'Alternate keys' in page.locator('#menu').text_content() and 'always the computer' in page.locator('#menu').text_content())
        page.get_by_role('button', name='Back', exact=True).click()
        page.get_by_role('button', name='Demo', exact=True).click()
        page.wait_for_function("game.mode==='demo'")
        check('demo preserved', page.evaluate("game.ais.every(Boolean) && game.match.fighters[1].id==='skarn'"))
        page.keyboard.press('Escape')
        check('demo exit', page.get_by_role('button', name='1 player', exact=True).count() == 1)
        page.get_by_role('button', name='1 player', exact=True).click()
        page.wait_for_function('game.previews.entries.length===8')
        page.set_viewport_size(dict(width=390,height=844))
        page.wait_for_timeout(350)
        check('narrow screen has no horizontal overflow', page.evaluate('document.querySelector("#menu").scrollWidth<=innerWidth'))
        page.locator('[data-action=continue]').scroll_into_view_if_needed()
        check('narrow screen navigation reachable', page.locator('[data-action=continue]').is_visible())
        check('no runtime errors', not errors, str(errors))
        b.close()
finally:
    (out / 'checks.json').write_text(json.dumps(dict(checks=checks,errors=errors),indent=2))
    if server: server.terminate()
print(f'{len(checks)} checks passed')
