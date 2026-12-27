"""
Testa o Mapeamento Visceral inteiro, sem abrir o navegador.

Percorre TODAS as combinações de respostas das 6 perguntas de escolha
(7 x 5 x 4 x 5 x 5 x 4 = 14.000) e confere:
  1. toda combinação chega a um resultado;
  2. todos os resultados possíveis aparecem pelo menos uma vez;
  3. os textos respeitam as regras de voz do DVÄRA;
  4. as frases que contradiriam certas respostas têm a variação certa cadastrada.

Como rodar:  python3 tests/testar_combinacoes.py
Limitação conhecida: a regra de pontuação está reescrita aqui em Python.
Se a função calc() do mapeamento.html mudar, este teste precisa mudar junto.
"""
import collections, itertools, json, pathlib, re, sys

HTML = pathlib.Path(__file__).resolve().parent.parent / "mapeamento.html"
D = json.loads(re.search(r"const D = (\{.*?\});\n", HTML.read_text(encoding="utf-8"), re.S).group(1))
ORDEM = ["M", "CF", "B", "V", "C"]
NOMES = dict(M="Merecimento", CF="Conforto", B="Busca", V="Vítima", C="Controle")
falhas = []

def resultado(resp):
    pts = collections.Counter(); acol = corpo = cond = False
    for q, i in zip(D["perg"], resp):
        op = q["opcoes"][i]; pts.update(op["p"])
        acol |= bool(op.get("acolhimento")); cond |= bool(op.get("dispara_condicional")); corpo |= "CO" in op["p"]
    a = dict(zip([q["id"] for q in D["perg"]], resp))
    if acol: return "Acolhimento"
    if corpo: return "Corpo"
    if cond: return "Extras (Impasse, Método ou Filtro)"
    mx = max(pts[k] for k in ORDEM)
    if mx == 0 or (mx <= 2 and a["pior"] == 4 and a["atitude"] != 4): return "Prontidão"
    return NOMES[[k for k in ORDEM if pts[k] == mx][0]]

# 1 e 2: todas as combinações
contagem = collections.Counter()
combos = list(itertools.product(*[range(len(q["opcoes"])) for q in D["perg"]]))
for resp in combos:
    contagem[resultado(resp)] += 1
esperados = {"Acolhimento", "Corpo", "Extras (Impasse, Método ou Filtro)", "Prontidão", *NOMES.values()}
for r in esperados - set(contagem):
    falhas.append(f"Resultado que nunca aparece: {r}")

# 3: regras de voz
texto = json.dumps(D, ensure_ascii=False)
for padrao, regra in [("!", "ponto de exclamação"), ("—", "travessão"), ("–", "travessão"),
                      ("diagnóstic", "palavra 'diagnóstico'"), ("DVÄRA Raiz", "nome antigo da Descida para Si"),
                      (r"[Nn]ão é [^.,]{1,40}, é ", "estrutura 'não é X, é Y'")]:
    if re.search(padrao, texto):
        falhas.append(f"Regra de voz quebrada: {regra}")

# 4: variações que evitam contradição
for chave in ["confN", "confT", "merN", "ctlN", "ctlT", "ctlF", "busT"]:
    if chave not in D:
        falhas.append(f"Falta a variação de texto {chave}")
    elif D[chave][0] not in texto.replace(json.dumps(D[chave], ensure_ascii=False), ""):
        falhas.append(f"A frase que a variação {chave} troca não existe mais no texto original")

print(f"{len(combos)} combinações testadas")
for r, n in contagem.most_common():
    print(f"  {r}: {n}")
if falhas:
    print("\nFALHOU:"); [print("  -", f) for f in falhas]; sys.exit(1)
print("\nTudo certo.")
