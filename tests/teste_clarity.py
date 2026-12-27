# Trava: o Clarity só pode existir na página de vendas, nunca em página com dado sensível.
import glob, re, sys
erros = []
for f in glob.glob('*.html'):
    s = open(f, encoding='utf-8').read()
    tem = 'clarity.ms' in s or "clarity(" in s
    if f != 'vendas.html' and tem:
        erros.append(f'{f} tem Clarity')
v = open('vendas.html', encoding='utf-8').read()
if 'CLARITY_OK' not in v or 'if(CLARITY_ID && CLARITY_OK)' not in v:
    erros.append('vendas.html sem a trava CLARITY_OK')
if erros: print('\n'.join(erros)); sys.exit(1)
print('Clarity: só na página de vendas, com trava de endereço')
