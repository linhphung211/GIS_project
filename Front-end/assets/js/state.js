export const state = {
    map: null,
    layerControl: null,
    duLieuAQI_Global: null,
    duLieuPhuongXa_Global: null,
    duLieuBieuDo_Global: null,
    hasUpdated: false
};

export function setMap(mapInstance) {
    state.map = mapInstance;
}

export function setLayerControl(control) {
    state.layerControl = control;
}

export function setDuLieuAQI(data) {
    state.duLieuAQI_Global = data;
}

export function setDuLieuPhuongXa(data) {
    state.duLieuPhuongXa_Global = data;
}

export function setDuLieuBieuDo(data) {
    state.duLieuBieuDo_Global = data;
}
