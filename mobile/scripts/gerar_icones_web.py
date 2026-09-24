"""Gera os ícones da versão web (tela de início do iPhone e manifesto).

O iPhone não aceita ícone transparente: o que é transparente vira PRETO na
tela de início. Então a logo (a mesma do launcher, `assets/icon.png`) vai
sobre fundo branco — o tema claro, que é o padrão do app. E o próprio iOS
arredonda os cantos; desenhar canto redondo aqui daria borda dupla.

Rodar:  python scripts/gerar_icones_web.py   (precisa do Pillow)
"""

from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
ORIGEM = RAIZ / "assets" / "icon.png"
DESTINO = RAIZ / "assets" / "web"

FUNDO = (255, 255, 255, 255)
# A arte ocupa 78% do lado: sobra respiro pro recorte do iOS e pra máscara
# circular que o Android aplica quando o site vira atalho.
OCUPACAO = 0.78

TAMANHOS = {"apple-touch-icon.png": 180, "icone-192.png": 192, "icone-512.png": 512}


def main() -> None:
    DESTINO.mkdir(parents=True, exist_ok=True)
    arte = Image.open(ORIGEM).convert("RGBA")
    arte = arte.crop(arte.getbbox())

    for nome, lado in TAMANHOS.items():
        tela = Image.new("RGBA", (lado, lado), FUNDO)
        alvo = round(lado * OCUPACAO)
        escala = alvo / max(arte.size)
        pequena = arte.resize(
            (round(arte.width * escala), round(arte.height * escala)), Image.LANCZOS
        )
        tela.alpha_composite(
            pequena, ((lado - pequena.width) // 2, (lado - pequena.height) // 2)
        )
        tela.convert("RGB").save(DESTINO / nome, optimize=True)
        print(f"{nome}: {lado}px")


if __name__ == "__main__":
    main()
