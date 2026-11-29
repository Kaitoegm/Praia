import { Marca } from "../../app/Marca";
import "./carregamento-ohana.css";

export function CarregamentoOhana() {
  return (
    <div className="carregamento-ohana" role="status" aria-label="Abrindo sua viagem">
      <div className="carregamento-ohana__ondas" aria-hidden="true">
        <i />
        <i />
        <i />
        <Marca />
      </div>
    </div>
  );
}
