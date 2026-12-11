/* =====================================
   AGRIGIS ADMIN CAMPOS
   Gestión de Campos / Unidades Productivas
===================================== */


console.log("AGRIGIS ADMIN CAMPOS cargado");

/*
 * v2 · 2026-12-10
 * - La función se llamaba renderCampos y SOBRESCRIBÍA la pestaña
 *   "Configurar campos" de admin.html (configuración global de
 *   formularios). Ahora es renderUnidadesProductivas, con pestaña propia.
 * - Datos en AGRIGIS_DB.campos, sincronizado con Supabase
 *   (agrigis_admin_campos) vía src/core/agrigis_database_core.js.
 * - predioId se guarda como texto (los ids de predio son texto).
 * - Eliminar envía a la papelera (recuperable).
 */
function _idIgual(a,b){ return String(a)===String(b); }



function renderUnidadesProductivas(container){


const campos = AGRIGIS_DB.campos || [];
const predios = AGRIGIS_DB.predios || [];



container.innerHTML = `

<section>

<h3>
Campos / Unidades Productivas
</h3>


<button class="btn-mini" id="btnNuevoCampo">
+ Nueva unidad productiva
</button>


<div id="formCampo"></div>



<div class="tbl-wrap">


<table>

<thead>

<tr>

<th>Predio</th>
<th>Campo</th>
<th>Cultivo</th>
<th>Variedad</th>
<th>Área ha</th>
<th>Edad</th>
<th>Estado</th>
<th>Acciones</th>

</tr>

</thead>


<tbody>


${
campos.length ?

campos.map(c=>{


const predio =
predios.find(
p=>_idIgual(p.id,c.predioId)
);


return `

<tr>

<td>
${predio ? predio.nombre:"Sin predio"}
</td>


<td>
${c.nombreCampo || ""}
</td>


<td>
${c.cultivo || ""}
</td>


<td>
${c.variedad || ""}
</td>


<td>
${c.area || 0}
</td>


<td>
${c.edad || ""}
</td>


<td>
${c.estado || ""}
</td>


<td>


<button 
class="btn-mini"
onclick="editarCampo('${c.id}')">
Editar
</button>


<button 
class="btn-mini"
onclick="eliminarCampo('${c.id}')">
Eliminar
</button>


</td>


</tr>


`;


}).join("")


:


`

<tr>

<td colspan="8">
No existen unidades productivas registradas
</td>

</tr>

`

}



</tbody>


</table>


</div>


</section>


`;



document
.getElementById("btnNuevoCampo")
.onclick=
()=>mostrarFormularioCampo();



}





function mostrarFormularioCampo(campo=null){



const div =
document.getElementById("formCampo");


const predios =
AGRIGIS_DB.predios || [];



div.innerHTML = `


<div class="card">


<h4>
${campo ? "Editar unidad productiva" : "Registrar unidad productiva"}
</h4>
${predios.length ? "" : '<p style="color:#b45309;font-size:12px;">Primero registra un predio en la pestaña Predios.</p>'}



<label>
Predio
</label>


<select id="campoPredio">


${
predios.map(p=>`

<option value="${p.id}" ${campo && _idIgual(campo.predioId,p.id) ? "selected" : ""}>
${p.nombre || p.codigo}
</option>

`).join("")
}


</select>



<label>
Nombre del campo
</label>

<input id="nombreCampo"
value="${campo?.nombreCampo || ""}">



<label>
Cultivo
</label>

<input id="cultivoCampo"
placeholder="Ejemplo: Cacao"
value="${campo?.cultivo || ""}">



<label>
Variedad
</label>

<input id="variedadCampo"
placeholder="Ejemplo: CCN-51"
value="${campo?.variedad || ""}">



<label>
Área (hectáreas)
</label>

<input 
type="number"
id="areaCampo"
value="${campo?.area || ""}">



<label>
Número de plantas
</label>

<input
type="number"
id="plantasCampo"
value="${campo?.plantas || ""}">



<label>
Edad del cultivo (años)
</label>

<input
id="edadCampo"
value="${campo?.edad || ""}">



<label>
Sistema productivo
</label>

<input
id="sistemaCampo"
placeholder="Ejemplo: Agroforestal"
value="${campo?.sistema || ""}">



<label>
Altitud (msnm)
</label>

<input
type="number"
id="altitudCampo"
value="${campo?.altitud || ""}">



<label>
Estado productivo
</label>


<select id="estadoCampo">


<option ${campo?.estado==="Producción"?"selected":""}>
Producción
</option>


<option ${campo?.estado==="Instalación"?"selected":""}>
Instalación
</option>


<option ${campo?.estado==="Descanso"?"selected":""}>
Descanso
</option>


</select>




<button 
class="btn-mini"
id="guardarCampo">

Guardar unidad productiva

</button>



</div>


`;



document
.getElementById("guardarCampo")
.onclick=
()=>guardarCampo(campo?.id);



}





function guardarCampo(id){

if(!document.getElementById("campoPredio").value){
alert("Selecciona un predio.");
return;
}



const nuevoCampo = {


id:
id || String(Date.now()),


predioId:
String(
document.getElementById("campoPredio").value
),


nombreCampo:
document.getElementById("nombreCampo").value,


cultivo:
document.getElementById("cultivoCampo").value,


variedad:
document.getElementById("variedadCampo").value,


area:
Number(
document.getElementById("areaCampo").value
),


plantas:
Number(
document.getElementById("plantasCampo").value
),


edad:
document.getElementById("edadCampo").value,


sistema:
document.getElementById("sistemaCampo").value,


altitud:
Number(
document.getElementById("altitudCampo").value
),


estado:
document.getElementById("estadoCampo").value,


fecha:
new Date().toISOString()


};




if(id){


const index =
AGRIGIS_DB.campos.findIndex(
c=>_idIgual(c.id,id)
);


if(index!==-1) AGRIGIS_DB.campos[index]=nuevoCampo;
else AGRIGIS_DB.campos.push(nuevoCampo);


}else{


AGRIGIS_DB.campos.push(nuevoCampo);


}



guardarDB();



renderUnidadesProductivas(
document.getElementById("tabContent")
);



}





function editarCampo(id){


const campo =
AGRIGIS_DB.campos.find(
c=>_idIgual(c.id,id)
);


mostrarFormularioCampo(campo);


}





function eliminarCampo(id){



if(confirm("¿Enviar unidad productiva a la papelera?")){


moverAPapelera("campos", id);



renderUnidadesProductivas(
document.getElementById("tabContent")
);



}


}