/* =====================================
   AGRIGIS ADMIN PAPELERA
   Registros eliminados desde el panel (recuperables)
   v1 · 2026-12-10
===================================== */

console.log("AGRIGIS ADMIN PAPELERA cargado");

const _NOMBRES_COLECCION = {
    predios: "Predio",
    campos: "Unidad productiva",
    primario: "Producción primaria",
    transformacion: "Transformación",
    productosTerminados: "Producto terminado"
};

function _resumenItem(col, it){
    it = it || {};
    if(col === "predios") return (it.codigo||"") + " · " + (it.nombre||"");
    if(col === "campos") return (it.nombreCampo||"") + " · " + (it.cultivo||"");
    if(col === "primario") return "Lote " + (it.lote||"") + " · " + (it.cantidad||0) + " kg";
    if(col === "transformacion") return (it.producto||"") + " · lote " + (it.lote||"");
    return it.producto || it.nombre || it.id || "";
}

function renderPapelera(container){

    const items = (AGRIGIS_DB.papelera || []).slice().reverse();
    const esc = v => String(v ?? "").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

    container.innerHTML = `
    <section>
      <h3>Papelera de reciclaje</h3>
      <p style="font-size:12px;color:var(--gray-500);">Los registros eliminados en el panel quedan aquí y pueden restaurarse. No se borra nada de forma permanente.</p>
      <div class="tbl-wrap"><table>
        <thead><tr><th>Tipo</th><th>Registro</th><th>Eliminado</th><th></th></tr></thead>
        <tbody>${
          items.length ? items.map(p=>`<tr>
            <td>${esc(_NOMBRES_COLECCION[p.coleccion] || p.coleccion)}</td>
            <td>${esc(_resumenItem(p.coleccion, p.item))}</td>
            <td>${p.eliminado ? new Date(p.eliminado).toLocaleString("es-PE") : "-"}</td>
            <td><button class="btn-mini" onclick="restaurarPapeleraUI('${esc(p.id)}')">Restaurar</button></td>
          </tr>`).join("")
          : `<tr><td colspan="4" class="empty">La papelera está vacía</td></tr>`
        }</tbody>
      </table></div>
    </section>`;
}

function restaurarPapeleraUI(papId){
    if(restaurarDePapelera(papId)){
        renderPapelera(document.getElementById("tabContent"));
    }
}

window.renderPapelera = renderPapelera;
window.restaurarPapeleraUI = restaurarPapeleraUI;
