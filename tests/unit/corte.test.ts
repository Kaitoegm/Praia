import { describe, expect, test } from "vitest";
import { regiaoCorte } from "../../src/features/album/corte";

describe("região de corte do feed", () => {
  test("foto alta em 4:5 corta topo e base, centraliza", () => {
    expect(regiaoCorte(1000, 3000, 4 / 5, { x: .5, y: .5, zoom: 1 }))
      .toEqual({ esquerda: 0, topo: 875, largura: 1000, altura: 1250 });
  });

  test("foto larga em 4:5 corta lados", () => {
    expect(regiaoCorte(3000, 1000, 4 / 5, { x: .5, y: .5, zoom: 1 }))
      .toEqual({ esquerda: 1100, topo: 0, largura: 800, altura: 1000 });
  });

  test("zoom 2 reduz a região pela metade", () => {
    const r = regiaoCorte(2000, 2000, 1, { x: .25, y: .75, zoom: 2 });
    expect(r).toEqual({ esquerda: 250, topo: 750, largura: 1000, altura: 1000 });
  });

  test("proporção original mantém a foto inteira no zoom 1", () => {
    expect(regiaoCorte(1600, 900, 1600 / 900, { x: .5, y: .5, zoom: 1 }))
      .toEqual({ esquerda: 0, topo: 0, largura: 1600, altura: 900 });
  });

  test("posição extrema não passa da borda", () => {
    const r = regiaoCorte(1000, 1000, 1, { x: 1, y: 1, zoom: 2 });
    expect(r.esquerda + r.largura).toBeLessThanOrEqual(1000);
    expect(r.topo + r.altura).toBeLessThanOrEqual(1000);
  });
});
