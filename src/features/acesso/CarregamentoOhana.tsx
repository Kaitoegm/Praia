import { useId } from "react";
import { Marca } from "../../app/Marca";
import "./carregamento-ohana.css";

export function CarregamentoOhana() {
  const corAgua = useId();
  return (
    <div className="carregamento-ohana" role="status" aria-label="Abrindo sua viagem">
      <svg className="carregamento-ohana__enchente" viewBox="0 0 240 240" aria-hidden="true">
        <defs>
          <radialGradient id={corAgua}>
            <stop stopColor="#effff3" />
            <stop offset=".46" stopColor="#a8e8d8" />
            <stop offset="1" stopColor="#299d9e" />
          </radialGradient>
        </defs>
        <path fill="#44bab5" d="M120 14C146 12 153 35 173 35c23 0 36 6 42 27 5 17-5 32 5 51 12 24 7 43-12 57-16 12-27 12-39 30-14 20-29 28-54 20-16-5-25-20-47-20-25 0-42-13-46-34-4-17 7-31-1-52-9-26 0-43 22-55 16-8 26-5 38-22 11-15 22-22 39-23Z" />
        <path fill={`url(#${corAgua})`} stroke="#d0fff0" strokeWidth="2" d="M118 23c26-2 30 24 55 23 18-1 30 5 34 21 4 17-6 31 4 51 10 21 5 34-12 47-16 12-24 10-38 29-12 17-27 23-44 17-18-6-27-19-48-20-23-1-36-10-38-27-2-17 8-32-1-52-9-20-1-35 18-45 16-8 27-6 42-24 10-12 15-19 28-20Z" />
      </svg>
      <div className="carregamento-ohana__logo" aria-hidden="true">
        <Marca />
      </div>
    </div>
  );
}
