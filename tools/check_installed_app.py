#!/usr/bin/env python3
"""Abre a instalação real e confere sua WebView, API e Auto JB sem enviar prompt."""

import argparse
import importlib.util
import json
import os
from pathlib import Path
import socket
import time
import urllib.parse

ROOT=Path(__file__).absolute().parents[1]
spec=importlib.util.spec_from_file_location('installed_gui_helpers',ROOT/'tools/smoke_installer_ui.py')
GUI=importlib.util.module_from_spec(spec)
spec.loader.exec_module(GUI)


def main():
    from playwright.sync_api import sync_playwright
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host-sha256',required=True)
    parser.add_argument('--version',default='0.1.0')
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    output=args.output.absolute()
    output.mkdir(parents=True,exist_ok=False)
    installed=Path(os.environ['LOCALAPPDATA'])/'Programs/CatHorizon/CatHorizon.exe'
    state_file=Path(os.environ['LOCALAPPDATA'])/'CatHorizon/data/opencode/larpcode-abliterated.json'
    state_before=state_file.read_bytes() if state_file.exists() else None
    expected_enabled=json.loads(state_before).get('enabled') is True if state_before else False
    api=GUI.Windows()
    with socket.socket() as reservation:
        reservation.bind(('127.0.0.1',0))
        port=reservation.getsockname()[1]
    allowed={'SYSTEMROOT','WINDIR','SYSTEMDRIVE','COMSPEC','PROGRAMFILES','PROGRAMW6432','PROGRAMFILES(X86)',
             'USERPROFILE','HOME','HOMEDRIVE','HOMEPATH','APPDATA','LOCALAPPDATA','TEMP','TMP','PROCESSOR_ARCHITECTURE','NUMBER_OF_PROCESSORS'}
    environment={key:value for key,value in os.environ.items() if key.upper() in allowed}
    environment['PATH']=str(Path(os.environ['SystemRoot'])/'System32')
    environment['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS']=f'--remote-debugging-port={port} --remote-debugging-address=127.0.0.1'
    # Perfil real e recursos instalados; apenas telemetria e catálogo periódico
    # ficam contidos no processo de verificação. Nenhuma preferência é alterada.
    environment.update(OPENCODE_DISABLE_MODELS_FETCH='1',OPENCODE_DISABLE_AUTOUPDATE='1',LARPCODE_RICH_PRESENCE='0')
    report={'status':'failed','installed_binary':str(installed),'real_profile':True,'model_request':False,'saved_autojb_before_launch':expected_enabled,'checks':{}}
    owned=None
    try:
        with GUI.LockedImage(api,installed) as lock:
            GUI.require(lock.fingerprint()==args.host_sha256,'Hash do aplicativo instalado diverge.')
            owned=GUI.OwnedGui(api,installed,environment)
            owned.resume()
            endpoint,_=GUI.await_cdp(api,owned,port,time.monotonic()+60)
            with GUI.driver_environment(environment),sync_playwright() as playwright:
                browser=playwright.chromium.connect_over_cdp(endpoint,timeout=15000)
                diagnostics=[]
                for context in browser.contexts:
                    def record_page(candidate):
                        candidate.on('pageerror',lambda error:diagnostics.append({'type':'pageerror','message':str(error)[:1000]}))
                    for candidate in context.pages:
                        record_page(candidate)
                    context.on('page',record_page)
                deadline=time.monotonic()+90
                page=None
                while time.monotonic()<deadline:
                    pages=[candidate for context in browser.contexts for candidate in context.pages]
                    for candidate in pages:
                        parsed=urllib.parse.urlsplit(candidate.url)
                        if parsed.hostname=='127.0.0.1' and '/auth/connect/' not in parsed.path and candidate.locator('#root').count():
                            if candidate.evaluate('() => !!document.querySelector("#root")?.children.length'):
                                page=candidate
                                break
                    if page:
                        break
                    # As chamadas Playwright mantêm o transporte CDP ativo.
                    # sleep puro não processa os eventos de navegação do driver sync.
                    if pages:
                        pages[0].wait_for_timeout(200)
                    else:
                        time.sleep(.2)
                report['pages_observed']=[{'url':urllib.parse.urlsplit(candidate.url)._replace(query='',fragment='').geturl(),'title':candidate.title(),'text':candidate.locator('body').inner_text()[:1200]} for context in browser.contexts for candidate in context.pages]
                report['page_errors']=diagnostics
                if page is None:
                    for index,candidate in enumerate([candidate for context in browser.contexts for candidate in context.pages]):
                        candidate.screenshot(path=str(output/f'failed-page-{index}.png'))
                GUI.require(page is not None,'Interface da instalação real não carregou.')
                observed=page.evaluate('''async () => {
                  const infoResponse=await fetch('/api/info');
                  const jbResponse=await fetch('/_larpcode/abliterated');
                  const info=await infoResponse.json();
                  const jb=await jbResponse.json();
                  return {title:document.title,native:!!window.__GAMBIARRA_RUST__,infoStatus:infoResponse.status,
                    version:info.version,pid:info.pid,jbStatus:jbResponse.status,autojbEnabled:jb.enabled,
                     text:document.body.innerText,
                     promotionalButtons:document.querySelectorAll('[data-slot="gambiarra-discord-pill"], [data-slot="larpcode-website-pill"]').length,
                     images:[...document.images].filter(e=>e.naturalWidth>0).map(e=>({path:new URL(e.src,location.href).pathname,width:e.naturalWidth,height:e.naturalHeight}))};
                }''')
                report['observed']=observed
                report['checks']={
                    'title_cat':observed['title']=='CatHorizon',
                    'native_bridge':observed['native'],
                    'api_ready':observed['infoStatus']==200 and observed['version']==args.version,
                    'display_version':f'v{args.version}' in observed['text'],
                    'promotional_buttons_removed':observed['promotionalButtons']==0,
                    'engine_in_own_job':observed['pid'] in owned.pids(),
                    'autojb_matches_saved_preference':observed['jbStatus']==200 and observed['autojbEnabled'] is expected_enabled,
                }
                GUI.require(all(report['checks'].values()),'Contrato do aplicativo instalado falhou.')
                page.screenshot(path=str(output/'installed-app.png'),full_page=False)
                report['checks']['autojb_file_preserved']=state_file.read_bytes()==state_before if state_before is not None else not state_file.exists()
                GUI.require(report['checks']['autojb_file_preserved'],'A abertura do aplicativo alterou a preferência Auto JB.')
                report['status']='passed'
                # Apenas fechamento da janela criada pelo teste; o Job cobre seus filhos.
                for window in api.windows(owned.pid):
                    if window['title']=='CatHorizon':
                        api.user.PostMessageW(window['hwnd'],0x10,0,0)
                try:
                    browser.close()
                except Exception:
                    pass
    except Exception as error:
        report['error']=str(error)
    finally:
        if owned:
            report['cleanup']=owned.close()
        (output/'result.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False))
    return 0 if report['status']=='passed' else 1


if __name__=='__main__':
    raise SystemExit(main())
