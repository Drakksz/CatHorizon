#!/usr/bin/env python3
"""Instala e reinstala o setup real no perfil atual, por autorização explícita.

Usa a janela real e o botão Instalar. Afeta arquivos, atalhos, PATH, registro
HKCU e as opções WARP selecionadas. Não envia prompts nem abre o aplicativo.
Requer Python 3.13/Playwright já instalados e --execute deliberado.
"""

import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import socket
import subprocess
import time
import winreg

ROOT = Path(__file__).absolute().parents[1]
SPEC = importlib.util.spec_from_file_location('installer_gui_tools', ROOT / 'tools/smoke_installer_ui.py')
GUI = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(GUI)


def sha256(path):
    value = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            value.update(chunk)
    return value.hexdigest()


def install(exe, expected, output, label, version):
    from playwright.sync_api import sync_playwright
    run_output = output / label
    run_output.mkdir()
    api = GUI.Windows()
    environment = {key:value for key,value in os.environ.items() if key.upper() in {
        'SYSTEMROOT','WINDIR','SYSTEMDRIVE','COMSPEC','PROGRAMFILES','PROGRAMW6432',
        'PROGRAMFILES(X86)','USERPROFILE','HOME','HOMEDRIVE','HOMEPATH','APPDATA',
        'LOCALAPPDATA','TEMP','TMP','PROCESSOR_ARCHITECTURE','NUMBER_OF_PROCESSORS',
    }}
    environment['PATH'] = str(Path(environment.get('SystemRoot',r'C:\Windows'))/'System32')
    environment['PATHEXT'] = '.COM;.EXE;.BAT;.CMD'
    with socket.socket() as reserved:
        reserved.bind(('127.0.0.1',0))
        port = reserved.getsockname()[1]
    environment['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS'] = f'--remote-debugging-port={port} --remote-debugging-address=127.0.0.1'
    report = {'phase':label,'real_installation':True,'success':False,'setup_sha256':expected}
    owned = None
    try:
        with GUI.LockedImage(api, exe) as lock:
            GUI.require(lock.fingerprint()==expected,'Hash do setup divergente antes da instalação.')
            owned = GUI.OwnedGui(api,exe,environment)
            owned.resume()
            endpoint,_ = GUI.await_cdp(api,owned,port,time.monotonic()+45)
            with GUI.driver_environment(environment), sync_playwright() as playwright:
                browser = playwright.chromium.connect_over_cdp(endpoint,timeout=15000)
                deadline = time.monotonic()+30
                page = None
                while time.monotonic()<deadline:
                    pages = [candidate for context in browser.contexts for candidate in context.pages]
                    for candidate in pages:
                        if candidate.locator('#installBtn').count():
                            page = candidate
                            break
                    if page:
                        break
                    time.sleep(.15)
                GUI.require(page is not None,'Wizard real não carregou.')
                expected_destination = str(Path(os.environ['LOCALAPPDATA'])/'Programs/CatHorizon')
                observed = page.evaluate('({destination:document.getElementById("destPath").textContent, network:document.getElementById("optNet").checked, desktop:document.getElementById("optDesktop").checked, path:document.getElementById("optPath").checked})')
                observed['title']=page.title()
                observed['brand']=page.locator('.tb-brand span').inner_text()
                GUI.require(observed['title']==f'CatHorizon {version}' and observed['brand']==f'CatHorizon {version}','Versão visível do instalador diverge da versão esperada.')
                GUI.require(observed['destination']==expected_destination,'Destino real do wizard inesperado.')
                GUI.require(all(observed[key] for key in ('network','desktop','path')),'As opções padrão não estão selecionadas.')
                # Espere o fim da animação antes de registrar as opções e clicar em Instalar.
                page.wait_for_function('document.getElementById("mainHead")?.innerText === "Instalar."',timeout=10000)
                observed['heading']=page.locator('#mainHead').inner_text()
                GUI.require(observed['heading']=='Instalar.','Título do instalador não estabilizou antes da captura.')
                page.screenshot(path=str(run_output/'before-install.png'))
                report['options']=observed
                # Clique real: sem interceptar IPC ou substituir o backend.
                page.locator('#installBtn').click(timeout=5000)
                deadline = time.monotonic()+180
                while time.monotonic()<deadline:
                    error = page.locator('#errMsg')
                    if error.is_visible() and error.inner_text().strip():
                        raise RuntimeError(error.inner_text().strip())
                    if page.locator('#launchBtn').is_visible():
                        report['success']=True
                        break
                    if owned.exit_code() is not None:
                        raise RuntimeError('Setup encerrou antes de confirmar conclusão.')
                    page.wait_for_timeout(250)
                GUI.require(report['success'],'Instalação não confirmou conclusão em 180 segundos.')
                report['progress']=page.locator('#progPct').inner_text()
                report['message']=page.locator('#progLog').inner_text()
                page.screenshot(path=str(run_output/'installed.png'))
                page.locator('#cancelBtn').click(timeout=5000)
                # O clique fecha o browser embutido junto com o processo do setup.
                # A desconexão CDP esperada não invalida a instalação concluída.
                try:
                    browser.close()
                except Exception:
                    pass
            GUI.require(lock.fingerprint()==expected,'Bytes do setup mudaram durante a instalação.')
    except Exception as error:
        report['success']=False
        report['error']=str(error)
    finally:
        if owned:
            report['cleanup']=owned.close()
        (run_output/'result.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return report


def validate_installed(destination, payload_manifest):
    verified=[]
    for entry in payload_manifest['files']:
        path=destination/entry['path']
        GUI.require(path.is_file() and path.stat().st_size==entry['size'] and sha256(path)==entry['sha256'], 'Arquivo instalado divergente: '+entry['path'])
        verified.append(entry['path'])
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER,r'Software\Microsoft\Windows\CurrentVersion\Uninstall\CatHorizon') as key:
        location=winreg.QueryValueEx(key,'InstallLocation')[0]
        version=winreg.QueryValueEx(key,'DisplayVersion')[0]
    GUI.require(Path(location)==destination and version==payload_manifest['version'],'Registro de desinstalação divergente.')
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER,'Environment') as key:
        path=winreg.QueryValueEx(key,'Path')[0]
    GUI.require(str(destination/'bin').casefold() in {entry.rstrip('\\').casefold() for entry in path.split(';')},'Comando cathorizon ausente do PATH do usuário.')
    menu=Path(os.environ['APPDATA'])/'Microsoft/Windows/Start Menu/Programs/CatHorizon'
    GUI.require((menu/'CatHorizon.lnk').is_file() and (menu/'CatHorizon CLI.lnk').is_file(),'Atalhos do Menu Iniciar ausentes.')
    # A interface gráfica deve abrir sem console; a CLI conserva sua janela interativa.
    script='''$ErrorActionPreference='Stop'
    $shell=New-Object -ComObject WScript.Shell
    $menu=Join-Path $env:APPDATA 'Microsoft/Windows/Start Menu/Programs/CatHorizon'
    $rows=@(foreach($name in @('CatHorizon.lnk','CatHorizon CLI.lnk')) {
      $link=$shell.CreateShortcut((Join-Path $menu $name))
      [pscustomobject]@{name=$name;target=$link.TargetPath;arguments=$link.Arguments}
    })
    ConvertTo-Json -InputObject $rows -Compress'''
    process=subprocess.run([str(Path(os.environ['SystemRoot'])/'System32/WindowsPowerShell/v1.0/powershell.exe'),
                            '-NoLogo','-NoProfile','-NonInteractive','-Command',script],
                           capture_output=True,text=True,encoding='utf-8',check=True,
                           creationflags=subprocess.CREATE_NO_WINDOW,timeout=15)
    shortcuts={row['name']:row for row in json.loads(process.stdout)}
    graphical=shortcuts['CatHorizon.lnk'];cli=shortcuts['CatHorizon CLI.lnk']
    GUI.require(Path(graphical['target'])==Path(os.environ['SystemRoot'])/'System32/wscript.exe'
                and graphical['arguments'].replace('/','\\')==f'//B //NoLogo "{destination / "installer/launch.vbs"}"'.replace('/','\\'),
                'Atalho gráfico não usa o launcher sem console.')
    GUI.require(Path(cli['target']).name.casefold()=='powershell.exe'
                and '-NoExit' in cli['arguments'] and cli['arguments'].endswith(' -Cli'),
                'Atalho da CLI perdeu seu modo interativo.')
    for name in ('launch.vbs','launch.ps1','uninstall.ps1'):
        expected=(ROOT/'native/installer/src/windows'/name).read_bytes()
        if name.endswith('.ps1'):
            expected=b'\xef\xbb\xbf'+expected
        GUI.require((destination/'installer'/name).read_bytes()==expected,
                    'Script instalado diverge da fonte validada: '+name)
    return {'verified_files':len(verified),'uninstall_registry_verified':True,'user_path_verified':True,
            'start_menu_shortcuts_verified':True,'graphical_shortcut_without_console':True,
            'interactive_cli_shortcut_preserved':True,'installed_launcher_sources_match':True}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--exe',type=Path,required=True)
    parser.add_argument('--sha256',required=True)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--execute',action='store_true',required=True)
    parser.add_argument('--version',default=(ROOT/'source/VERSION').read_text(encoding='utf-8').strip())
    args=parser.parse_args()
    exe=args.exe.absolute()
    GUI.require(sha256(exe)==args.sha256.lower(),'Hash esperado do setup não confere.')
    output=args.output.absolute()
    output.mkdir(exist_ok=False,parents=True)
    destination=Path(os.environ['LOCALAPPDATA'])/'Programs/CatHorizon'
    state=Path(os.environ['LOCALAPPDATA'])/'CatHorizon/data/opencode/larpcode-abliterated.json'
    state_before=state.read_bytes() if state.is_file() else None
    report={'setup':str(exe),'destination':str(destination),'state_preexisting':state_before is not None,'runs':[],'success':False,'model_request':False}
    try:
        first=install(exe,args.sha256.lower(),output,'01-install',args.version)
        report['runs'].append(first)
        GUI.require(first['success'],'Primeira instalação falhou: '+first.get('error',''))
        manifest=json.loads((destination/'package-manifest.json').read_text(encoding='utf-8'))
        report['first_validation']=validate_installed(destination,manifest)
        state_first=state.read_bytes()
        if state_before is None:
            state_json=json.loads(state_first)
            GUI.require(state_json.get('enabled') is True and state_json.get('profile')=='auto','Auto JB não iniciou ON/auto no perfil novo.')
        else:
            GUI.require(state_first==state_before,'Preferências anteriores alteradas.')
        report['autojb_first_install']='fresh ON/auto' if state_before is None else 'existing bytes preserved'
        second=install(exe,args.sha256.lower(),output,'02-reinstall',args.version)
        report['runs'].append(second)
        GUI.require(second['success'],'Reinstalação falhou: '+second.get('error',''))
        report['reinstall_validation']=validate_installed(destination,manifest)
        GUI.require(state.read_bytes()==state_first,'Reinstalação alterou preferências Auto JB.')
        report['autojb_reinstall_preserved']=True
        report['success']=True
    except Exception as error:
        report['error']=str(error)
    (output/'result.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False))
    return 0 if report['success'] else 1


if __name__=='__main__':
    raise SystemExit(main())
