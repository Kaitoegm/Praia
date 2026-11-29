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
      <div className="carregamento-ohana__ondas" aria-hidden="true">
        <svg className="carregamento-ohana__mar carregamento-ohana__mar--fundo" viewBox="0 0 280 240">
          <path fill="#82d9c9" d="M17 143C14 113 44 83 86 68c44-16 88-12 115 0 20 9 37 6 40-7 12 16 4 31-11 35 21 11 34 29 31 45-26-30-71-48-131-43-52 4-88 24-105 55Z" />
          <path fill="#299d9e" d="M18 144c13-35 55-61 106-67 54-6 83 3 106 19 19 10 29 29 31 45-23-21-61-39-114-36-51 3-96 18-122 48Z" />
          <path fill="#f3fff4" d="M52 88c37-26 91-38 138-24 24 7 46 14 51-3 5 12-2 22-14 24-18 3-31-9-49-13-42-10-82-1-126 16Z" />
          <path fill="none" stroke="#bcf3df" strokeWidth="2" strokeLinecap="round" d="M40 117c25-23 60-32 87-34m98 25c11 5 20 12 26 20" />
          <circle cx="251" cy="61" r="3" fill="#5ebdb3" />
          <circle cx="258" cy="71" r="1.7" fill="#5ebdb3" />
        </svg>
        <div className="carregamento-ohana__orbita">
          <svg viewBox="0 0 280 240">
            <path fill="#268c9c" d="M34 154C10 107 41 54 97 33c30-11 62-12 88-2 14 5 25 3 28-8 13 11 9 28-5 35-11 5-25 1-37-3-34-11-71-5-100 15-29 20-44 51-37 84Z" />
            <path fill="#64cfc3" d="M34 154C20 108 51 65 95 43c34-17 66-15 93-6 12 4 24 2 25-14 8 12 1 25-10 28-12 3-23-6-39-8-37-6-75 9-101 33-21 20-31 46-29 78Z" />
            <path fill="#edfff4" d="M49 77C78 40 132 19 179 32c17 5 29 9 34-9 6 11-1 22-12 23-11 1-23-8-42-10-40-5-81 14-110 41Z" />
            <g className="carregamento-ohana__respingos" fill="#4ab9b3">
              <path d="M223 27c0-7 7-15 14-17 1 8-5 16-14 17Z" />
              <path d="M226 39c7-4 14-3 18 1-5 5-12 5-18-1Z" />
              <circle cx="219" cy="13" r="2.5" />
            </g>
          </svg>
        </div>
        <Marca />
        <svg className="carregamento-ohana__mar carregamento-ohana__mar--frente" viewBox="0 0 280 240">
          <path fill="#207f8d" d="M21 133c11 32 56 53 122 53 48 0 86-11 108-38 10-12 8-27-5-28 16-7 30 5 29 22-3 38-58 69-128 70-69 1-123-22-132-54-3-10-1-18 6-25Z" />
          <path fill="#4bbdb5" d="M20 135c2 22 45 44 101 45 54 1 94-5 117-30 12-13 10-25 2-29 15-8 33 3 29 22-5 28-52 54-120 58-65 4-120-18-131-44-3-7-2-14 2-22Z" />
          <path fill="#a6e9d6" d="M20 136c16 20 52 37 98 39 46 2 87-2 113-24 10-8 18-22 9-30 15-2 20 12 10 26-25 34-80 47-132 44-51-3-88-22-98-55Z" />
          <path fill="#f7fff0" d="M20 136c20 23 53 34 97 39 42 4 90-4 113-24 12-10 15-21 10-30 12 3 11 20 1 30-21 24-68 36-116 32-49-3-86-17-105-47Z" />
          <path fill="none" stroke="#a6e9d6" strokeWidth="2" strokeLinecap="round" d="M43 176c16 10 39 17 65 19m61-1c32-4 54-12 71-25" />
          <path fill="#6bc9bc" d="M233 116c-5-6-3-12 0-15 5 4 6 10 0 15Zm15-7c0-5 4-9 9-10 1 5-3 10-9 10Z" />
          <circle cx="225" cy="106" r="2" fill="#63b6b1" />
        </svg>
      </div>
    </div>
  );
}
