import markdown, pathlib, re

root = pathlib.Path(__file__).parent.parent  # build.py fica em _fonte/
out = root / 'site'
src = root / '_fonte'

# Contato público aprovado, lido do texto aprovado da política
# WhatsApp da Charkali (número aprovado em 27/12/2026)
WHATSAPP = 'https://wa.me/5519997365999?text=Oi%2C%20vim%20pelo%20site%20da%20Charkali%20e%20quero%20conversar%20sobre%20um%20sistema.'
CONTACT = re.search(r'mailto:([^)?\s]+)', (src / 'privacidade.md').read_text()).group(1)

# Geometria do símbolo (viewBox 0 0 200 200): triângulo + espiral num traço só
TRI = 'M100 156 L26 156 L100 28 L174 156 L100 156'
SPI = ('M100 29.5 L100 71.646 A33 33 0 0 1 126.5 104 A26.5 26.5 0 0 1 73.5 104 '
       'A20 20 0 0 1 113.5 104 A13.5 13.5 0 0 1 86.5 104 A7 7 0 0 1 100.5 104')


def mark(sw=7, cls='', label=True):
    aria = 'role="img" aria-label="Símbolo da Charkali"' if label else 'aria-hidden="true"'
    return (f'<svg class="{cls}" viewBox="0 0 200 200" {aria}>'
            f'<path d="{TRI}" fill="none" stroke="currentColor" stroke-width="{sw}" stroke-linejoin="miter" stroke-miterlimit="10"/>'
            f'<path d="{SPI}" fill="none" stroke="currentColor" stroke-width="{sw}" stroke-linejoin="miter"/></svg>')


# Desenho grande da página inicial: o símbolo com as linhas de construção (régua e compasso)
HERO_MARK = f'''<svg class="draw" viewBox="23.6 23.4 152.8 135" role="img" aria-label="Símbolo da Charkali: um triângulo que desce e se enrola numa espiral, num traço só">
<path class="stroke s1" pathLength="1" d="{TRI}" fill="none" stroke-width="4.2" stroke-linejoin="miter" stroke-miterlimit="10"/>
<path class="stroke s2" pathLength="1" d="{SPI}" fill="none" stroke-width="4.2" stroke-linejoin="miter"/>
</svg>'''

FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Instrument+Sans:wght@400;500;600&display=swap" rel="stylesheet">')

CSS = """
:root{
  --grafite:#24272C; --fundo:#1D1F23; --marfim:#ECE6DA; --papel:#F3EFE7;
  --nevoa:#A7A195; --linha-escura:rgba(236,230,218,.13); --tinta:#2A2C30; --apoio:#625E57; --linha-clara:#D9D2C4;
  --serif:'Cormorant Garamond',Georgia,serif; --sans:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;font:400 17px/1.62 var(--sans);color:var(--tinta);background:var(--papel)}
a{color:inherit;text-decoration-thickness:1px;text-underline-offset:.22em}
a:focus-visible{outline:2px solid currentColor;outline-offset:4px;border-radius:2px}
.wordmark{font-family:var(--serif);font-weight:600;letter-spacing:.16em}

/* Página inicial */
body.home{background:var(--grafite);color:var(--marfim)}
.hero{min-height:100svh;display:grid;grid-template-columns:minmax(0,6fr) minmax(0,6fr);overflow:hidden;column-gap:clamp(24px,4vw,64px);align-items:center;
  max-width:1360px;margin:0 auto;padding:clamp(28px,5vw,72px)}
.hero .id{align-self:end;padding-bottom:clamp(24px,8vh,96px)}
.hero h1{margin:0;font-size:clamp(48px,6.6vw,108px);line-height:.9;font-weight:600;font-family:var(--serif);letter-spacing:.12em;margin-left:-.04em}
.hero .ramo{margin:clamp(18px,2.4vw,30px) 0 0;max-width:20ch;font-size:clamp(19px,1.7vw,25px);line-height:1.32;font-weight:400;color:var(--marfim)}
.hero .prova{margin:clamp(12px,1.5vw,18px) 0 0;max-width:40ch;font-size:16px;line-height:1.5;color:var(--nevoa);text-wrap:balance}
.hero .contato{display:inline-block;margin-top:calc(clamp(28px,4vw,48px) - 11px);font-size:16px;color:var(--nevoa);text-decoration:none;
  border-bottom:1px solid var(--linha-escura);padding-top:11px;padding-bottom:6px;transition:color .2s,border-color .2s}
.hero .contato:hover{color:var(--marfim);border-color:var(--marfim)}
.contato+br+.contato{margin-top:3px}
.hero .teste{display:table;margin-top:clamp(26px,3.4vw,42px);background:var(--marfim);color:var(--grafite);font-size:17px;font-weight:600;line-height:1.3;text-align:center;text-wrap:balance;
  text-decoration:none;padding:14px 22px;border-radius:9px;transition:background .2s}
.hero .teste:hover{background:#fff}
.hero .teste+.contato{margin-top:clamp(14px,2vw,24px)}
@media (max-width:359px){.home h1{font-size:38px}}
.hero .figura{justify-self:center;width:min(86%,520px);color:var(--marfim)}
.draw{display:block;width:100%;height:auto;overflow:visible}
.draw .stroke{stroke:var(--marfim);stroke-dasharray:1;stroke-dashoffset:0}
@media (prefers-reduced-motion:no-preference){
  .draw .s1{stroke-dashoffset:1;opacity:0;animation:traca 1.5s cubic-bezier(.65,0,.35,1) .5s forwards,mostra 0s linear .55s forwards}
  .draw .s2{stroke-dashoffset:1;opacity:0;animation:traca 1.9s cubic-bezier(.45,0,.25,1) 1.95s forwards,mostra 0s linear 2s forwards}
}
@keyframes traca{to{stroke-dashoffset:0}}
@keyframes mostra{to{opacity:1}}

/* Rodapé (comum) */
.rodape{background:var(--fundo);color:var(--nevoa);font-size:14.5px;line-height:1.6}
.rodape .in{max-width:1360px;margin:0 auto;padding:clamp(36px,5vw,64px) clamp(28px,5vw,72px) 40px;
  display:grid;grid-template-columns:minmax(0,5fr) minmax(0,3fr) minmax(0,4fr);gap:32px 48px}
.rodape .marca{display:flex;gap:14px;align-items:flex-start;color:var(--marfim)}
.rodape .marca svg{width:30px;height:30px;flex:none;margin-top:2px}
.rodape .marca .wordmark{font-size:19px;display:block;line-height:1.2}
.rodape p{margin:0}
.rodape h2{font:500 13.5px/1.4 var(--sans);color:var(--marfim);margin:0 0 10px;letter-spacing:.01em}
.rodape ul{list-style:none;margin:0;padding:0}
.rodape li{margin:0 0 6px}
.rodape a{text-decoration:none;color:var(--nevoa)}
.rodape a:hover{color:var(--marfim);text-decoration:underline}
.rodape .fim{grid-column:1/-1;border-top:1px solid var(--linha-escura);padding-top:20px;font-size:13px}

/* Páginas de documento */
.topo{background:var(--grafite);color:var(--marfim)}
.topo .in{max-width:1180px;margin:0 auto;padding:18px clamp(20px,4vw,48px);display:flex;align-items:center;justify-content:space-between;gap:20px}
.topo a.marca{display:flex;align-items:center;gap:12px;text-decoration:none;padding:7px 0;margin:-7px 0}
.topo svg{width:28px;height:28px}
.topo .wordmark{font-size:20px}
.topo nav{display:flex;gap:22px;font-size:14.5px}
.topo nav a{text-decoration:none;color:var(--nevoa)}
.topo nav a:hover,.topo nav a[aria-current]{color:var(--marfim)}
.doc{max-width:1180px;margin:0 auto;padding:clamp(40px,6vw,80px) clamp(20px,4vw,48px) clamp(56px,7vw,96px);
  display:grid;grid-template-columns:minmax(0,3fr) minmax(0,8fr);gap:clamp(32px,5vw,80px)}
.doc aside{position:sticky;top:28px;align-self:start;font-size:14.5px}
.doc aside .rot{color:var(--apoio);margin:0 0 12px}
.doc aside ol{list-style:none;margin:0;padding:0 0 0 14px;border-left:1px solid var(--linha-clara)}
.doc aside li{margin:0 0 8px;line-height:1.35}
.doc aside a{text-decoration:none;color:var(--apoio)}
.doc aside a:hover{color:var(--tinta)}
.doc article{max-width:68ch}
.doc h1{font:600 clamp(40px,5vw,64px)/1.02 var(--serif);margin:0 0 14px;letter-spacing:-.005em}
.doc h1+p{color:var(--apoio);font-size:15px;margin:0 0 34px}
.doc h2{font:600 28px/1.2 var(--serif);margin:46px 0 10px;scroll-margin-top:24px}
.doc ul,.doc ol{padding-left:1.25em}
.doc li{margin:5px 0}
.doc table{width:100%;border-collapse:collapse;margin:18px 0;font-size:15.5px}
.doc th,.doc td{text-align:left;vertical-align:top;padding:11px 14px 11px 0;border-bottom:1px solid var(--linha-clara)}
.doc th{font-weight:600;border-bottom:1.5px solid var(--tinta)}

@media (max-width:860px){
  .hero{grid-template-columns:1fr;align-content:center;gap:8px;min-height:auto;padding-top:40px;padding-bottom:56px}
  .hero .figura{order:-1;justify-self:center;width:min(58vw,300px);margin:8px 0 28px}
  .hero .id{padding-bottom:0;text-align:center}
  .hero h1{margin-left:0;padding-left:.12em}
  .hero .ramo,.hero .prova{margin-left:auto;margin-right:auto}
  .hero .teste{margin-left:auto;margin-right:auto}
  .rodape .in{grid-template-columns:1fr 1fr}
  .rodape .marca-col{grid-column:1/-1}
  .doc{grid-template-columns:1fr}
  .doc aside{position:static;border-bottom:1px solid var(--linha-clara);padding-bottom:20px}
  .topo nav{display:none}
}
@media (max-width:520px){body{font-size:16px}.rodape .in{grid-template-columns:1fr}.doc table{font-size:14.5px}}
"""

DOCS = [('privacidade', 'Política de Privacidade'), ('termos', 'Termos de Uso'), ('exclusao-de-dados', 'Exclusão de dados')]


def rodape():
    links = ''.join(f'<li><a href="/{s}">{n}</a></li>' for s, n in DOCS)
    return (f'<footer class="rodape"><div class="in">'
            f'<div class="marca-col"><div class="marca">{mark(9, label=False)}<div><span class="wordmark">CHARKALI</span>'
            f'<p>Desenvolvimento de sistemas e automação</p></div></div></div>'
            f'<div><h2>Documentos</h2><ul>{links}</ul></div>'
            f'<div><h2>Empresa</h2><p>65.542.364 Charlotte Venditti Hebling<br>CNPJ 65.542.364/0001-49<br>Campinas, SP, Brasil</p>'
            f'<p style="margin-top:10px"><a href="mailto:{CONTACT}">{CONTACT}</a><br><a href="{WHATSAPP}">WhatsApp (19) 99736-5999</a></p></div>'
            f'<p class="fim">© 2026 Charkali</p></div></footer>')


def head(title, desc, path):
    return f"""<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#24272C">
<link rel="canonical" href="https://charkali.pages.dev{path}">
<link rel="icon" href="/favicon.png" type="image/png"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}"><meta property="og:type" content="website"><meta property="og:url" content="https://charkali.pages.dev{path}"><meta property="og:image" content="https://charkali.pages.dev/assets/icone.png">
{FONTS}
<style>{CSS}</style></head>"""


def slugify(t):
    import unicodedata
    t = unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


def doc_page(slug, name, desc):
    html = markdown.markdown((src / f'{slug}.md').read_text(), extensions=['tables'])
    heads = []

    def add_id(m):
        txt = re.sub('<[^>]+>', '', m.group(1))
        sid = slugify(txt)
        heads.append((sid, txt))
        return f'<h2 id="{sid}">{m.group(1)}</h2>'
    html = re.sub(r'<h2>(.*?)</h2>', add_id, html)
    toc = ''.join(f'<li><a href="#{i}">{t}</a></li>' for i, t in heads)
    nav = ''.join(f'<a href="/{s}"' + (' aria-current="page"' if s == slug else '') + f'>{n}</a>' for s, n in DOCS)
    body = (f'<body><header class="topo"><div class="in"><a class="marca" href="/" aria-label="Charkali, página inicial">'
            f'{mark(9, label=False)}<span class="wordmark">CHARKALI</span></a><nav aria-label="Documentos">{nav}</nav></div></header>'
            f'<main class="doc"><aside aria-label="Nesta página"><p class="rot">Nesta página</p><ol>{toc}</ol></aside>'
            f'<article>{html}</article></main>{rodape()}</body></html>\n')
    return head(f'{name} · Charkali', desc, f'/{slug}') + body


descs = {
    'privacidade': 'Como a Charkali trata dados pessoais no serviço de mensagens pelo WhatsApp e neste site, conforme a LGPD.',
    'termos': 'Termos de uso dos sistemas e automações da Charkali.',
    'exclusao-de-dados': 'Como pedir a exclusão dos seus dados guardados pelos sistemas da Charkali.',
}
for s, n in DOCS:
    (out / f'{s}.html').write_text(doc_page(s, n, descs[s]))

home = (head('Charkali · Desenvolvimento de sistemas e automação', 'Charkali: desenvolvimento de sistemas e automação.', '/')
        + '<body class="home"><main class="hero"><div class="id"><h1>CHARKALI</h1>'
        + '<p class="ramo">Desenvolvimento de sistemas e automação</p>'
        + '<p class="prova">Empresa verificada pela Meta e Provedora de Tecnologia do WhatsApp. Trabalhamos com a API oficial.</p>'
        + '<a class="teste" href="/agenda">Teste a agenda que se confirma sozinha</a>'
        + f'<a class="contato" href="mailto:{CONTACT}">{CONTACT}</a><br><a class="contato" href="{WHATSAPP}">WhatsApp (19) 99736-5999</a></div>'
        + f'<div class="figura">{HERO_MARK}</div></main>{rodape()}</body></html>\n')
(out / 'index.html').write_text(home)

(out / 'robots.txt').write_text('User-agent: *\nAllow: /\n')
(out / '404.html').write_text(head('Página não encontrada · Charkali', 'Página não encontrada.', '/404')
                              + '<body class="home"><main class="hero"><div class="id"><h1 style="font-size:clamp(40px,6vw,80px)">Página não encontrada</h1>'
                              + '<a class="contato" href="/">Voltar para a página inicial</a></div></main></body></html>\n')
print(sorted(p.name for p in out.iterdir()))
