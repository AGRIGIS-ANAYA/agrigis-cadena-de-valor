/* =====================================
   AGRIGIS ADMIN PRIMARIO
   Gestión de producción agrícola
===================================== */


console.log("AGRIGIS ADMIN PRIMARIO cargado");
// v2 · 2026-12-10: campoId como texto (compatibilidad con ids de campos) y eliminación a papelera.



function renderPrimario(container){


const registros = AGRIGIS_DB.primario || [];

const campos = AGRIGIS_DB.campos || [];



container.innerHTML = `


<section>


<h3>
Producción primaria
</h3>


<button class="btn-mini" id="btnNuevoPrimario">

+ Nuevo registro de producción

</button>


<div id="formPrimario"></div>



<div class="tbl-wrap">


<table>


<thead>

<tr>

<th>Campo</th>
<th>Cultivo</th>
<th>Lote</th>
<th>Fecha cosecha</th>
<th>Cantidad kg</th>
<th>Estado</th>
<th>Acciones</th>

</tr>

</thead>


<tbody>



${
registros.length ?

registros.map(r=>{


const campo =
campos.find(
c=>String(c.id)===String(r.campoId)
);


return `


<tr>


<td>
${campo ? campo.nombreCampo:"Sin campo"}
</td>


<td>
${campo ? campo.cultivo:""}
</td>


<td>
${r.lote}
</td>


<td>
${r.fecha}
</td>


<td>
${r.cantidad}
</td>


<td>
${r.estado}
</td>


<td>


<button 
class="btn-mini"
onclick="editarPrimario(${r.id})">

Editar

</button>


<button
class="btn-mini"
onclick="eliminarPrimario(${r.id})">

Eliminar

</button>


</td>


</tr>


`;


}).join("")


:


`

<tr>
<td colspan="7">
No existen registros de producción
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
.getElementById("btnNuevoPrimario")
.onclick=
()=>mostrarFormularioPrimario();


}




function mostrarFormularioPrimario(registro=null){



const div =
document.getElementById("formPrimario");


const campos =
AGRIGIS_DB.campos || [];



div.innerHTML=`


<div class="card">


<h4>
Registrar producción primaria
</h4>



<label>
Campo / Unidad Productiva
</label>


<select id="primarioCampo">


${
campos.map(c=>`

<option value="${c.id}">

${c.nombreCampo} -
${c.cultivo}

</option>

`).join("")
}


</select>




<label>
Código del lote
</label>


<input
id="lotePrimario"
placeholder="Ejemplo CAC-2026-001"
value="${registro?.lote || ""}">



<label>
Fecha de cosecha
</label>


<input
type="date"
id="fechaPrimario"
value="${registro?.fecha || ""}">



<label>
Cantidad cosechada (kg)
</label>


<input
type="number"
id="cantidadPrimario"
value="${registro?.cantidad || ""}">



<label>
Estado del proceso
</label>


<select id="estadoPrimario">


<option>
Cosechado
</option>


<option>
Fermentación
</option>


<option>
Secado
</option>


<option>
Almacenado
</option>


</select>



<button
class="btn-mini"
id="guardarPrimario">

Guardar producción

</button>



</div>


`;



document
.getElementById("guardarPrimario")
.onclick=
()=>guardarPrimario(registro?.id);



}





function guardarPrimario(id){

const loteIngresado =
document.getElementById("lotePrimario").value.trim();

const existe =
AGRIGIS_DB.primario.some(p=>

    p.lote.toLowerCase() === loteIngresado.toLowerCase() &&
    p.id!==id

);

if(existe){

    alert(
        "Ya existe un lote con ese código. Usa otro código de lote."
    );

    return;

}
const registro={


id:
id || Date.now(),


campoId:
String(
document.getElementById("primarioCampo").value
),


lote:
document.getElementById("lotePrimario").value,


fecha:
document.getElementById("fechaPrimario").value,


cantidad:
Number(
document.getElementById("cantidadPrimario").value
),
disponible:
id ? AGRIGIS_DB.primario.find(p=>p.id===id)?.disponible : Number(
document.getElementById("cantidadPrimario").value
),


estado:
document.getElementById("estadoPrimario").value,


fechaRegistro:
new Date().toISOString()


};




if(id){


const index =
AGRIGIS_DB.primario.findIndex(
p=>p.id===id
);


AGRIGIS_DB.primario[index]=registro;


}else{


AGRIGIS_DB.primario.push(registro);


}



guardarDB();



renderPrimario(
document.getElementById("tabContent")
);



}





function editarPrimario(id){


const registro =
AGRIGIS_DB.primario.find(
p=>p.id===id
);


mostrarFormularioPrimario(registro);


}




function eliminarPrimario(id){


if(confirm("¿Enviar registro de producción a la papelera?")){


moverAPapelera("primario", id);



renderPrimario(
document.getElementById("tabContent")
);


}


}