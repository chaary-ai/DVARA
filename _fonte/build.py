import markdown, pathlib, re

root = pathlib.Path(__file__).parent.parent  # build.py fica em _fonte/
out = root / 'site'
src = root / '_fonte'

# Contato público aprovado: lido do próprio texto aprovado da política
CONTACT = re.search(r'mailto:([^)?\s]+)', (src / 'privacidade.md').read_text()).group(1)

symbol = (out / 'assets/simbolo.svg').read_text()
symbol = re.sub(r'width="\d+" height="\d+"', 'width="34" height="34" aria-hidden="true"', symbol, count=1)

CSS = """
:root{--g:#24272C;--iv:#F3EFE7;--mut:#6B6862;--line:#DCD5C8}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--iv);color:var(--g);font:400 17px/1.65 'Jost',system-ui,-apple-system,'Segoe UI',sans-serif}
a{color:var(--g);text-underline-offset:3px}
header.top{border-bottom:1px solid var(--line)}
header.top .in{max-width:760px;margin:0 auto;padding:18px 24px;display:flex;align-items:center;gap:12px}
header.top a.brand{display:flex;align-items:center;gap:12px;text-decoration:none}
.wordmark{font:600 22px/1 'Cormorant Garamond',Georgia,serif;letter-spacing:.16em}
main{max-width:760px;margin:0 auto;padding:40px 24px 56px}
h1{font:600 40px/1.15 'Cormorant Garamond',Georgia,serif;margin:0 0 6px;letter-spacing:.01em}
h1+p{color:var(--mut);font-size:15px;margin-top:0}
h2{font:600 26px/1.25 'Cormorant Garamond',Georgia,serif;margin:38px 0 8px}
ul,ol{padding-left:1.3em}li{margin:4px 0}
table{width:100%;border-collapse:collapse;margin:14px 0;font-size:15.5px}
th,td{text-align:left;vertical-align:top;padding:10px 12px;border-bottom:1px solid var(--line)}
th{font-weight:500;border-bottom:1.5px solid var(--g)}
footer{border-top:1px solid var(--line);color:var(--mut);font-size:14px}
footer .in{max-width:760px;margin:0 auto;padding:22px 24px 36px;display:flex;flex-wrap:wrap;gap:6px 18px}
footer a{color:var(--mut)}
.home{min-height:calc(100vh - 140px);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:48px 24px}
.home img.mark{width:120px;height:auto}
.home h1.wm{font:600 46px/1 'Cormorant Garamond',Georgia,serif;letter-spacing:.16em;margin:22px 0 0;padding-left:.16em}
.home .sub{font:400 14px/1.4 'Jost',sans-serif;letter-spacing:.22em;text-transform:uppercase;color:var(--mut);margin:18px 0 26px}
.home .mail{font-size:16px}
@media (max-width:560px){body{font-size:16px}h1{font-size:32px}h2{font-size:23px}table{font-size:14.5px}th,td{padding:8px 6px}}
"""

LEGAL = 'Charkali · 65.542.364 Charlotte Venditti Hebling · CNPJ 65.542.364/0001-49 · Campinas, SP'
FOOT = ('<footer><div class="in"><span>' + LEGAL + '</span>'
        '<a href="/privacidade">Política de Privacidade</a><a href="/termos">Termos de Uso</a>'
        '<a href="/exclusao-de-dados">Exclusão de dados</a>'
        '<a href="mailto:' + CONTACT + '">' + CONTACT + '</a></div></footer>')


def page(title, desc, body, path, header=True):
    hdr = ('<header class="top"><div class="in"><a class="brand" href="/" aria-label="Charkali, página inicial">'
           + symbol + '<span class="wordmark">CHARKALI</span></a></div></header>') if header else ''
    return f"""<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="https://charkali.pages.dev{path}">
<link rel="icon" href="/favicon.png" type="image/png"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}"><meta property="og:type" content="website"><meta property="og:url" content="https://charkali.pages.dev{path}"><meta property="og:image" content="https://charkali.pages.dev/assets/icone.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Jost:wght@400;500&display=swap" rel="stylesheet">
<style>{CSS}</style></head>
<body>{hdr}{body}{FOOT}</body></html>
"""


pages = {
    'privacidade': ('Política de Privacidade · Charkali',
                    'Como a Charkali trata dados pessoais no serviço de mensagens pelo WhatsApp e neste site, conforme a LGPD.'),
    'termos': ('Termos de Uso · Charkali', 'Termos de uso dos sistemas e automações da Charkali.'),
    'exclusao-de-dados': ('Exclusão de dados · Charkali',
                          'Como pedir a exclusão dos seus dados guardados pelos sistemas da Charkali.'),
}
for slug, (t, d) in pages.items():
    html = markdown.markdown((src / f'{slug}.md').read_text(), extensions=['tables'])
    (out / f'{slug}.html').write_text(page(t, d, f'<main>{html}</main>', f'/{slug}'))

home = ('<main class="home"><img class="mark" src="/assets/simbolo.svg" alt="" aria-hidden="true">'
        '<h1 class="wm">CHARKALI</h1>'
        '<p class="sub">Desenvolvimento de sistemas e automação</p>'
        '<p class="mail"><a href="mailto:' + CONTACT + '">' + CONTACT + '</a></p></main>')
(out / 'index.html').write_text(page('Charkali · Desenvolvimento de sistemas e automação',
                                     'Charkali: desenvolvimento de sistemas e automação.', home, '/', header=False))
(out / 'robots.txt').write_text('User-agent: *\nAllow: /\n')
(out / '404.html').write_text(page('Página não encontrada · Charkali', 'Página não encontrada.',
                                   '<main><h1>Página não encontrada</h1><p>Volte para a <a href="/">página inicial</a>.</p></main>',
                                   '/404'))
print(sorted(p.name for p in out.iterdir()))
