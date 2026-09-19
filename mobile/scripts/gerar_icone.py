"""Gera os ícones do app a partir de código.

Por que em código e não num editor: ícone tem regras duras que só se verificam
medindo. A arte do adaptive icon do Android precisa caber no círculo central de
66dp de uma tela de 108dp (61% da largura) — fora disso o launcher corta, e
cada fabricante corta num formato diferente. Gerando por script, a área segura
é uma constante conferida, não um "achei que cabia".

O desenho: um anel de 7 segmentos — a semana. Os cumpridos acesos, os que
faltam apagados. É a Rotina do app virada símbolo, e sobrevive a 48px porque
tem uma silhueta só.

Rodar:  python scripts/gerar_icone.py
"""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parent.parent
ASSETS = RAIZ / "assets"

# Desenha grande e reduz: é o antialiasing do pobre, e fica melhor que o
# antialiasing nativo do PIL em arco grosso.
SUPER = 4

FUNDO_TOPO = (36, 28, 49)
FUNDO_BASE = (19, 17, 24)

# Roxo da marca, do claro ao escuro — o mesmo `primary` do app.
ACESO_DE = (206, 182, 250)
ACESO_ATE = (139, 99, 224)
APAGADO = (74, 64, 96)

SEGMENTOS = 7
ACESOS = 5
FOLGA_GRAUS = 14.0

# Fração da tela ocupada pelo anel. No adaptive icon do Android o limite é
# 66/108 = 0,611; fico abaixo disso de propósito, pra sobrar respiro visual.
OCUPACAO_SEGURA = 0.52
OCUPACAO_CHEIA = 0.62  # no icon.png não há máscara de launcher, então pode crescer


def interpolar(a: tuple[int, int, int], b: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))  # type: ignore[return-value]


def fundo_gradiente(lado: int) -> Image.Image:
    """Gradiente vertical sutil: dá profundidade sem virar enfeite."""
    img = Image.new("RGB", (1, lado))
    for y in range(lado):
        img.putpixel((0, y), interpolar(FUNDO_TOPO, FUNDO_BASE, y / max(1, lado - 1)))
    return img.resize((lado, lado), Image.Resampling.BILINEAR)


def desenhar_anel(
    lado: int,
    ocupacao: float,
    monocromatico: bool = False,
) -> Image.Image:
    """O anel de 7 segmentos, em RGBA transparente."""
    grande = lado * SUPER
    img = Image.new("RGBA", (grande, grande), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    diametro = grande * ocupacao
    espessura = diametro * 0.155
    caixa = [
        (grande - diametro) / 2,
        (grande - diametro) / 2,
        (grande + diametro) / 2,
        (grande + diametro) / 2,
    ]

    passo = 360 / SEGMENTOS
    arco = passo - FOLGA_GRAUS

    for i in range(SEGMENTOS):
        # Começa no topo e anda no sentido horário, como se lê um relógio.
        inicio = -90 + i * passo + FOLGA_GRAUS / 2
        aceso = i < ACESOS

        if monocromatico:
            cor = (255, 255, 255, 255 if aceso else 90)
        elif aceso:
            cor = (*interpolar(ACESO_DE, ACESO_ATE, i / max(1, ACESOS - 1)), 255)
        else:
            cor = (*APAGADO, 255)

        d.arc(caixa, inicio, inicio + arco, fill=cor, width=round(espessura))

        # Pontas arredondadas: o PIL não tem stroke cap, então desenho um
        # círculo do diâmetro da espessura em cada extremidade do arco. Sem
        # isso os segmentos terminam em corte reto e o anel fica duro.
        #
        # O raio é o do EIXO do traço, não o da caixa: o `arc` do PIL engrossa
        # para DENTRO da caixa, então a linha de centro fica meia espessura
        # mais para dentro. Usando o raio da caixa, as pontas sobravam para
        # fora e o anel virava uma engrenagem.
        raio_meio = diametro / 2 - espessura / 2
        for graus in (inicio, inicio + arco):
            rad = math.radians(graus)
            cx = grande / 2 + raio_meio * math.cos(rad)
            cy = grande / 2 + raio_meio * math.sin(rad)
            r = espessura / 2
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=cor)

    return img.resize((lado, lado), Image.Resampling.LANCZOS)


def salvar(img: Image.Image, nome: str) -> None:
    caminho = ASSETS / nome
    img.save(caminho)
    print(f"  {nome:<34} {img.size[0]}x{img.size[1]} {img.mode}")


def main() -> None:
    print("gerando ícones:")

    # icon.png — usado pelo iOS e como reserva. Sem máscara de launcher aqui,
    # então o fundo vai até a borda e a marca pode ocupar mais.
    icone = fundo_gradiente(1024).convert("RGBA")
    icone.alpha_composite(desenhar_anel(1024, OCUPACAO_CHEIA))
    salvar(icone.convert("RGB"), "icon.png")

    # Adaptive icon: fundo e frente são camadas separadas, porque o Android as
    # move uma sobre a outra na animação do launcher.
    salvar(fundo_gradiente(512).convert("RGBA"), "android-icon-background.png")
    salvar(desenhar_anel(512, OCUPACAO_SEGURA), "android-icon-foreground.png")

    # Camada monocromática (Android 13+, ícone temático): silhueta branca, que
    # o sistema recolore com a cor do papel de parede.
    salvar(desenhar_anel(432, OCUPACAO_SEGURA, monocromatico=True), "android-icon-monochrome.png")

    # Splash: a marca sozinha, sobre a cor de fundo definida no app.json.
    salvar(desenhar_anel(1024, 0.55), "splash-icon.png")

    salvar(icone.resize((48, 48), Image.Resampling.LANCZOS).convert("RGB"), "favicon.png")


if __name__ == "__main__":
    main()
