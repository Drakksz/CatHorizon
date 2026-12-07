#!/usr/bin/env python3
"""Confere a instalação real; chamadas a modelos exigem --check-provider-models."""

import argparse
import faulthandler
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import socket
import time
import threading
import traceback
import urllib.parse

ROOT=Path(__file__).absolute().parents[1]
spec=importlib.util.spec_from_file_location('installed_gui_helpers',ROOT/'tools/smoke_installer_ui.py')
GUI=importlib.util.module_from_spec(spec)
spec.loader.exec_module(GUI)


def main():
    from playwright.sync_api import sync_playwright
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host-sha256',required=True)
    parser.add_argument('--engine-sha256',help='Confere também o motor instalado antes de abrir o host.')
    parser.add_argument('--version',default=(ROOT/'source/VERSION').read_text(encoding='utf-8').strip())
    parser.add_argument('--check-network-startup',action='store_true')
    parser.add_argument('--exercise-autojb-generation',action='store_true',help='Ativa Auto JB e testa os controles reais de geração, sem enviar prompt.')
    parser.add_argument('--exercise-marketplace',action='store_true',help='Abre o catálogo público e instala um perfil pela interface sem alterar a seleção.')
    parser.add_argument('--check-about',action='store_true')
    parser.add_argument('--check-opencode-import',action='store_true')
    parser.add_argument('--check-provider-models',help='Modelos separados por vírgula; envia uma solicitação real curta por modelo pela API instalada.')
    parser.add_argument('--check-gateway-model',help='Faz uma chamada real curta pelo servidor próprio, usando um modelo de seu catálogo separado.')
    parser.add_argument('--set-gateway-default',action='store_true',help='Define o modelo verificado como padrão do servidor somente quando ainda não há escolha salva.')
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    output=args.output.absolute()
    output.mkdir(parents=True,exist_ok=False)
    installed=Path(os.environ['LOCALAPPDATA'])/'Programs/CatHorizon/CatHorizon.exe'
    state_file=Path(os.environ['LOCALAPPDATA'])/'CatHorizon/data/opencode/larpcode-abliterated.json'
    state_before=state_file.read_bytes() if state_file.exists() else None
    # Preserve a private recovery copy before explicitly exercising saved UI preferences.
    # This file lives only in the diagnostic directory, never in public top-level reports.
    if args.exercise_autojb_generation and state_before is not None:
        (output/'autojb-before.private.json').write_bytes(state_before)
    expected_enabled=json.loads(state_before).get('enabled') is True if state_before else False
    if args.check_opencode_import:
        integration=Path(os.environ['LOCALAPPDATA'])/'CatHorizon/integrations.json'
        source=Path(json.loads(integration.read_text(encoding='utf-8'))['opencodeConfigFile'])
        source_hash=hashlib.sha256(source.read_bytes()).hexdigest()
    api=GUI.Windows()
    with socket.socket() as reservation:
        reservation.bind(('127.0.0.1',0))
        port=reservation.getsockname()[1]
    allowed={'SYSTEMROOT','WINDIR','SYSTEMDRIVE','COMSPEC','PROGRAMFILES','PROGRAMW6432','PROGRAMFILES(X86)',
             'USERPROFILE','HOME','HOMEDRIVE','HOMEPATH','APPDATA','LOCALAPPDATA','TEMP','TMP','PROCESSOR_ARCHITECTURE','NUMBER_OF_PROCESSORS'}
    environment={key:value for key,value in os.environ.items() if key.upper() in allowed}
    if args.check_opencode_import:
        for name in ('XINGCHI_API_KEY','FREEGG_API_KEY','AGENTROUTER_API_KEY','CODEX_GATEWAY_API_KEY'):
            if os.environ.get(name):
                environment[name]=os.environ[name]
    environment['PATH']=str(Path(os.environ['SystemRoot'])/'System32')
    environment['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS']=f'--remote-debugging-port={port} --remote-debugging-address=127.0.0.1'
    # Perfil real e recursos instalados; apenas telemetria e catálogo periódico
    # ficam contidos no processo de verificação. Mutações de Auto JB exigem a
    # opção explícita exercise-autojb-generation e ficam registradas no relatório.
    environment.update(OPENCODE_DISABLE_MODELS_FETCH='1',OPENCODE_DISABLE_AUTOUPDATE='1',LARPCODE_RICH_PRESENCE='0')
    report={'status':'failed','installed_binary':str(installed),'real_profile':True,'model_request':False,'saved_autojb_before_launch':expected_enabled,'checks':{}}
    if args.engine_sha256:
        installed_engine=installed.parent/'engine/opencode-cli.exe'
        report['installed_engine_sha256']=hashlib.sha256(installed_engine.read_bytes()).hexdigest()
        GUI.require(report['installed_engine_sha256']==args.engine_sha256.lower(),'Hash do motor instalado diverge do build final.')
    owned=None
    def stage(value):
        report['stage']=value
        (output/'progress.json').write_text(json.dumps(report,ensure_ascii=True,indent=2),encoding='utf-8')
    def timeout():
        if report.get('error'):
            report['initial_error']=report['error']
        report.update(status='failed',error=f'A verificação instalada excedeu {watchdog_seconds} segundos.',last_stage=report.get('stage'))
        faulthandler.dump_traceback()
        if owned is not None:
            try:
                report['cleanup']=owned.close()
            except Exception:
                pass
        (output/'result.json').write_text(json.dumps(report,ensure_ascii=True,indent=2),encoding='utf-8')
        os._exit(1)
    watchdog_seconds=150+80*len(args.check_provider_models.split(',')) if args.check_provider_models else 150
    if args.check_gateway_model:
        watchdog_seconds+=100
    watchdog=threading.Timer(watchdog_seconds,timeout)
    watchdog.daemon=True
    watchdog.start()
    try:
        stage('launch')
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
                stage('application-loaded')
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
                if args.check_network_startup:
                    startup=Path(os.environ['LOCALAPPDATA'])/'CatHorizon/network-startup.json'
                    network=json.loads(startup.read_text(encoding='utf-8'))
                    report['network_startup']=network
                    report['checks']['warp_connected_and_gui_started']=(network.get('skipped') is False
                        and network.get('connection',{}).get('connected') is True
                        and network.get('connection',{}).get('proxy_ready') is True
                        and network.get('gui',{}).get('running') is True)
                    GUI.require(report['checks']['warp_connected_and_gui_started'],'Startup não confirmou conexão e interface WARP.')
                if args.check_opencode_import:
                    expected={'xingchi','freegg','agentrouter','agentrouter-gemini'}
                    model_deadline=time.monotonic()+20
                    while True:
                        models=page.evaluate('''async directory => {
                      const url=new URL('/api/model',location.href);
                      url.searchParams.set('location[directory]',directory);
                      const response=await fetch(url);const value=await response.json();
                      return {status:response.status,models:(value.data??[]).map(x=>({providerID:x.providerID,id:x.id}))};
                        }''',str(integration.parent))
                        if expected<={x['providerID'] for x in models['models']} or time.monotonic()>=model_deadline:
                            break
                        page.wait_for_timeout(250)
                    report['opencode_model_observation']=models
                    GUI.require(models['status']==200 and expected<={x['providerID'] for x in models['models']},'Provedores do JSONC original não apareceram na aplicação.')
                    report['opencode_import']={'original_source_sha256':source_hash,'models':[x for x in models['models'] if x['providerID'] in expected]}
                    report['checks']['original_jsonc_providers_available']=True
                    GUI.require(report['network_startup'].get('local_proxy',{}).get('healthy') is True,'Proxy local configurado não confirmou saúde.')
                    report['checks']['configured_local_proxy_healthy']=True
                    origin=urllib.parse.urlsplit(page.url)
                    page.goto(urllib.parse.urlunsplit((origin.scheme,origin.netloc,'/settings','tab=providers','')),wait_until='domcontentloaded')
                    section=page.locator('[data-component="custom-providers-section"]')
                    for provider in ('xingchi','freegg','agentrouter'):
                        section.locator(f'[data-cathorizon-provider-row="{provider}"]').wait_for(state='visible',timeout=20000)
                    report['checks']['imported_providers_editable_in_settings']=True
                    page.screenshot(path=str(output/'providers.png'),full_page=False)
                if args.exercise_autojb_generation:
                    workspace=output/'workspace'
                    workspace.mkdir()
                    location=page.evaluate('''async directory => {
                      const url=new URL('/api/location',location.href);
                      url.searchParams.set('location[directory]',directory);
                      const response=await fetch(url); return {status:response.status};
                    }''',str(workspace))
                    GUI.require(location['status']==200,'Workspace de verificação não abriu.')
                    page.goto(page.url.split('?')[0].split('#')[0].rstrip('/')+'/',wait_until='domcontentloaded')
                    page.get_by_role('button',name=re.compile(r'^(Nova sessão|New session)$',re.I)).first.click(timeout=20000)
                    toggle=page.locator('[data-slot="larpcode-abliterated-toggle"]')
                    toggle.wait_for(state='visible',timeout=20000)
                    # The initial OFF placeholder is disabled until the saved preference loads.
                    # Read its state only after that load, before choosing whether to click.
                    page.wait_for_function('''() => {
                      const control=document.querySelector('[data-slot="larpcode-abliterated-toggle"]');
                      return !!control&&!control.disabled;
                    }''',timeout=20000)
                    if toggle.get_attribute('aria-pressed')!='true':
                        with page.expect_response(lambda response:'/_larpcode/abliterated?enabled=1' in response.url and response.request.method=='POST') as changed:
                            toggle.click()
                        GUI.require(changed.value.status==200,'Clique ON do Auto JB falhou.')
                    page.get_by_role('button',name='Edit Auto JB instructions',exact=True).click()
                    generation=page.get_by_role('button',name=re.compile(r'^Automatic generation: (On|Off)$'))
                    generation.wait_for(state='visible',timeout=15000)
                    original=generation.inner_text()
                    for index in range(2):
                        with page.expect_response(lambda response:response.url.endswith('/_larpcode/abliterated/generation') and response.request.method=='POST') as changed:
                            generation.click()
                        GUI.require(changed.value.status==200,'Preferência de geração não salvou pela interface.')
                        desired=('Automatic generation: Off' if original.endswith('On') else 'Automatic generation: On') if index==0 else original
                        generation=page.get_by_role('button',name=desired,exact=True)
                        generation.wait_for(state='visible',timeout=10000)
                    if generation.inner_text().endswith('Off'):
                        with page.expect_response(lambda response:response.url.endswith('/_larpcode/abliterated/generation') and response.request.method=='POST') as changed:
                            generation.click()
                        GUI.require(changed.value.status==200,'Ativar geração automática falhou.')
                    manual=page.get_by_role('button',name='Generate and activate local profile',exact=True)
                    GUI.require(manual.is_enabled(),'Selecione um modelo para testar a geração manual.')
                    with page.expect_response(lambda response:'/_larpcode/abliterated/generate?' in response.url and response.request.method=='POST') as generated:
                        manual.click()
                    generated_response=generated.value
                    generated_body=generated_response.json()
                    GUI.require(generated_response.status==200 and generated_body.get('ok') is True,'Geração manual por clique falhou.')
                    page.locator('#autojb-preset').select_option('auto')
                    page.wait_for_function('''async () => {
                      const response=await fetch('/_larpcode/abliterated'); const state=await response.json();
                      return response.ok && state.enabled && state.selection==='auto' && state.autoGenerate;
                    }''',timeout=10000)
                    report['autojb_generation_ui']={'toggle_on':True,'generation_preference_roundtrip':True,
                        'manual_generated_profile':generated_body['active']['id'],'final_selection':'auto','model_inference':False}
                    report['checks']['autojb_generation_controls_passed']=True
                    page.screenshot(path=str(output/'autojb-generation.png'),full_page=False)
                    GUI.require(not list(workspace.iterdir()),'O teste alterou o workspace vazio.')
                if args.exercise_marketplace:
                    marketplace_state_before=state_file.read_bytes() if state_file.exists() else None
                    stage('marketplace-list')
                    origin=urllib.parse.urlsplit(page.url)
                    marketplace_url=urllib.parse.urlunsplit((origin.scheme,origin.netloc,'/settings','tab=marketplace',''))
                    with page.expect_response(lambda response:'/marketplace/jailbreaks?' in response.url and response.request.method=='GET',timeout=60000) as loaded:
                        page.goto(marketplace_url,wait_until='domcontentloaded')
                    catalog_response=loaded.value
                    catalog=catalog_response.json()
                    GUI.require(catalog_response.status==200 and catalog.get('data'),'Catálogo público não carregou.')
                    GUI.require(catalog.get('source')=='public-site','Este teste exige acesso público sem chave.')
                    preview=page.get_by_role('button',name=re.compile(r'^(Ver prompt|Preview)$')).first
                    preview.wait_for(state='visible',timeout=20000)
                    page.screenshot(path=str(output/'marketplace.png'),full_page=False)
                    first=catalog['data'][0]
                    stage('marketplace-preview')
                    with page.expect_response(lambda response:response.url.endswith('/marketplace/jailbreaks/'+first['slug']),timeout=30000) as detail:
                        preview.click()
                    prompt=detail.value.json().get('data',{})
                    GUI.require(detail.value.status==200 and len(prompt.get('body',''))>0,'Prompt completo indisponível.')
                    install_button=page.get_by_role('dialog').last.get_by_role('button',name=re.compile(r'^(Instalar em|Install to) '))
                    report['marketplace_dialogs']=[{'text':dialog.inner_text()[:450],
                        'buttons':dialog.get_by_role('button').all_text_contents()} for dialog in page.get_by_role('dialog').all()[:4]]
                    stage('marketplace-install')
                    try:
                        with page.expect_response(lambda response:response.url.endswith('/_larpcode/jb/install') and response.request.method=='POST',timeout=20000) as installed_prompt:
                            install_button.click(timeout=15000)
                        stage('marketplace-response')
                        saved=installed_prompt.value.json()
                    except Exception as failure:
                        report['marketplace_error']={'message':str(failure),'traceback':traceback.format_exc()[-6000:]}
                        stage('marketplace-failed')
                        raise
                    GUI.require(installed_prompt.value.status==200 and saved.get('ok') is True,'Instalação do perfil público falhou.')
                    GUI.require(saved.get('item',{}).get('body')==prompt['body'],'Conteúdo instalado diverge do catálogo.')
                    GUI.require((state_file.read_bytes() if state_file.exists() else None)==marketplace_state_before,'Instalação sem ativação alterou a preferência Auto JB.')
                    report['marketplace']={'public_without_key':True,'catalog_total':catalog.get('pagination',{}).get('total'),
                        'downloaded_slug':first['slug'],'prompt_length':len(prompt['body']),'installed_source':saved['item']['source'],
                        'saved_preferences_preserved':True,'model_inference':False}
                    report['checks']['public_marketplace_browse_preview_install']=True
                if args.check_about:
                    stage('about')
                    origin=urllib.parse.urlsplit(page.url)
                    page.goto(urllib.parse.urlunsplit((origin.scheme,origin.netloc,'/settings','tab=about','')),wait_until='domcontentloaded')
                    about=page.locator('.settings-about-content')
                    about.wait_for(state='visible',timeout=15000)
                    text=about.inner_text().strip()
                    GUI.require(text=='Aqui é o Brasil caralho','Texto original do Sobre foi alterado ou outro controle permaneceu.')
                    GUI.require(about.get_by_role('button',name=re.compile('discord',re.I)).count()==0,'Discord ainda aparece no Sobre.')
                    report['checks']['about_original_text_without_discord']=True
                    report['about']={'text':text,'discord_buttons':0}
                    page.screenshot(path=str(output/'about.png'),full_page=False,timeout=15000)
                if args.check_provider_models:
                    stage('live-providers')
                    report['model_request']=True
                    report['provider_calls']=[]
                    for reference in args.check_provider_models.split(','):
                        provider,model=reference.split('/',1)
                        reply=page.evaluate('''async model => {
                          const response=await fetch('/api/experimental/generate/text',{
                            method:'POST',headers:{'Content-Type':'application/json'},
                            body:JSON.stringify({model,prompt:'Responda apenas OK.'}),
                            signal:AbortSignal.timeout(75000)});
                          const body=await response.json();
                          return {http:response.status,passed:response.ok&&!!body.data?.text?.trim(),
                            upstream_status:body.status??null,reason:body.reason??null};
                        }''',{'providerID':provider,'id':model})
                        report['provider_calls'].append({'model':reference,**reply})
                        stage('live-providers')
                    report['checks']['real_installed_provider_inference']=all(row['passed'] for row in report['provider_calls'])
                    GUI.require(report['checks']['real_installed_provider_inference'],'Uma chamada real de provedor falhou na instalação final.')
                if args.check_gateway_model:
                    stage('own-gateway')
                    report['model_request']=True
                    gateway=page.evaluate(r'''async ({model,setDefault}) => {
                      const control=await fetch('/_larpcode/gateway');
                      let {status,models=[]}=await control.json();
                      if(!control.ok||!status?.running)return {running:false};
                      let configuredDefault=false;
                      if(setDefault&&!status.defaultModel){
                        const saved=await fetch('/_larpcode/gateway',{method:'POST',
                          headers:{'Content-Type':'application/json'},body:JSON.stringify({model})});
                        const body=await saved.json();
                        if(!saved.ok||!body.ok)return {running:true,configuration_failed:true};
                        status=body.status;models=body.models??models;configuredDefault=true;
                      }
                      const denied=['xingchi','freegg','agentrouter','agentrouter-gemini'];
                      const anonymous=await fetch(status.baseURL+'/models');
                      const headers={'Content-Type':'application/json','Authorization':'Bearer '+status.apiKey};
                      const inventory=await fetch(status.baseURL+'/models',{headers});
                      const catalog=await inventory.json();
                      const hasModel=catalog.data?.some(entry=>entry.id===model);
                      if(!hasModel)return {running:true,model_available:false};
                      const response=await fetch(status.baseURL+'/chat/completions',{
                        method:'POST',headers,body:JSON.stringify({model,messages:[{role:'user',content:'Responda apenas OK.'}],stream:false}),
                        signal:AbortSignal.timeout(90000)});
                      const body=await response.json();
                      return {running:true,model_available:true,baseURL:status.baseURL,model,
                        configured_default_model:configuredDefault,defaultModel:status.defaultModel,
                        own_key_configured:typeof status.apiKey==='string'&&status.apiKey.length>=16,
                        anonymous_http:anonymous.status,catalog_http:inventory.status,
                        separate_catalog:models.every(entry=>!denied.includes(entry.providerID)),
                        http:response.status,response_nonempty:!!body.choices?.[0]?.message?.content?.trim(),
                        upstream_status:body.error?.status??null,
                        error_codes:['content-blocked','client_not_allowed','rate_limit','context_length_exceeded',
                          'insufficient_quota','MissingSessionID','InvalidRequest','Authentication','Transport',
                          'ECONNREFUSED','ETIMEDOUT','timeout','too many tokens','model_not_found']
                          .filter(code=>String(body.error?.message??'').toLowerCase().includes(code.toLowerCase())),
                        error_first_line:String(body.error?.message??'').split('\n')[0].slice(0,200)
                          .replace(/(?:sk[-_]|Bearer\s+)[A-Za-z0-9._-]{8,}/gi,'[REDACTED]'),
                        error_type:body.error?.type??null};
                    }''',{'model':args.check_gateway_model,'setDefault':args.set_gateway_default})
                    report['own_gateway']=gateway
                    report['checks']['own_gateway_real_inference_and_separation']=(gateway.get('running') is True
                        and gateway.get('own_key_configured') is True and gateway.get('anonymous_http')==401
                        and gateway.get('separate_catalog') is True and gateway.get('http')==200
                        and gateway.get('response_nonempty') is True)
                    GUI.require(report['checks']['own_gateway_real_inference_and_separation'],'O servidor próprio não confirmou inferência e separação do catálogo.')
                report['page_errors']=diagnostics
                GUI.require(not diagnostics,'Erros JavaScript observados durante a verificação.')
                report['status']='passed'
                if args.check_opencode_import:
                    GUI.require(hashlib.sha256(source.read_bytes()).hexdigest()==source_hash,'JSONC original alterado durante o teste.')
                    report['checks']['original_jsonc_file_preserved']=True
                stage('close')
                # O contexto Playwright encerra seu transporte ao sair. Evitamos
                # Browser.close após WM_CLOSE em uma WebView já desconectada.
                # Apenas fechamento da janela criada pelo teste; o Job cobre seus filhos.
                for window in api.windows(owned.pid):
                    if window['title']=='CatHorizon':
                        api.user.PostMessageW(window['hwnd'],0x10,0,0)
                report['cleanup']=owned.close()
                owned=None
    except Exception as error:
        report['status']='failed'
        report['error']=str(error)
        report['traceback']=traceback.format_exc()[-7000:]
        stage('failed')
    finally:
        watchdog.cancel()
        exercised_state=state_file.read_bytes() if args.exercise_autojb_generation and state_file.exists() else None
        if owned:
            report['cleanup']=owned.close()
        if args.exercise_autojb_generation and state_before is not None:
            # All product processes owned by this run have stopped before restoration.
            temporary_state=state_file.with_name(state_file.name+'.verification-'+str(os.getpid())+'.tmp')
            try:
                if state_file.read_bytes()!=exercised_state:
                    raise RuntimeError('A preferência mudou após o teste; alteração concorrente preservada.')
                with temporary_state.open('xb') as stream:
                    stream.write(state_before)
                os.replace(temporary_state,state_file)
                restored=state_file.read_bytes()==state_before
                report['autojb_original_state_restored']=restored
                if not restored:
                    raise RuntimeError('A preferência Auto JB anterior não foi restaurada.')
            except Exception as error:
                report['status']='failed'
                report['preference_restore_error']=type(error).__name__
            finally:
                temporary_state.unlink(missing_ok=True)
        (output/'result.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False))
    return 0 if report['status']=='passed' else 1


if __name__=='__main__':
    raise SystemExit(main())
