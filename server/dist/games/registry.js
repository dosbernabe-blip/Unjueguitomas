import { desconfioCiegoEngine } from './desconfioCiego.js';
import { elRegaloEngine } from './elRegalo.js';
import { igualOMasAltoEngine } from './igualOMasAlto.js';
import { unoOriginalEngine } from './unoOriginal.js';
const ENGINES = {
    igual_o_mas_alto: igualOMasAltoEngine,
    el_regalo: elRegaloEngine,
    desconfio_ciego: desconfioCiegoEngine,
    uno_original: unoOriginalEngine,
};
export function getGameEngine(mode) {
    return ENGINES[mode];
}
//# sourceMappingURL=registry.js.map