/* =====================================
   AGRIGIS ADMIN TRANSFORMACIÓN
   Gestión de procesos de transformación
===================================== */


console.log("AGRIGIS ADMIN TRANSFORMACION cargado");
// v2 · 2026-12-10: eliminación a papelera (recuperable).



function renderTransformacion(container){


const registros =
AGRIGIS_DB.transformacion || [];



container.innerHTML = `


<section>


<h3>
Transformación de productos
</h3>


<button class="btn-mini" id="btnNuevaTransformacion">

+ Nuevo proceso

</button>


<div id="formTransformacion"></div>



<div class="tbl-wrap">


<table>


<thead>

<tr>

<th>Lote origen</th>
<th>Producto</th>
<th>Cantidad</th>
<th>Fecha</th>
<th>Estado</th>
<th>Acciones</th>

</tr>


</thead>


<tbody>


${
registros.length ?

registros.map(t=>`

<tr>

<td>${t.lote}</td>

<td>${t.producto}</td>

<td>${t.cantidad}</td>

<td>${t.fecha}</td>

<td>${estadoTransformacion(t.estado)}</td>

<td>

<button 
class="btn-mini"
onclick="editarTransformacion('${t.id}')">
Editar
</button>


<button 
class="btn-mini"
onclick="eliminarTransformacion('${t.id}')">
Eliminar
</button>


</td>

</tr>


`).join("")


:

`

<tr>

<td colspan="6">
No existen procesos registrados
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
.getElementById("btnNuevaTransformacion")
.onclick=
()=>mostrarFormularioTransformacion();


}





function mostrarFormularioTransformacion(registro=null){


const div =
document.getElementById("formTransformacion");



div.innerHTML=`


<div class="card">


<h4>
Registrar transformación
</h4>

<label>
Lote origen (Producción Primaria)
</label>

<select id="loteTransformacion">

${
AGRIGIS_DB.primario
.filter(p=>p.disponible>0)
.map(p=>`

<option value="${p.id}">
${p.lote}
- Disponible:
${p.disponible} kg
</option>

`).join("")
}

</select>



<label>
Lote producto terminado
</label>


<input
id="loteProductoTransformacion"
placeholder="Ejemplo PT-2026-001"
value="${registro?.loteProducto || ""}">



<label>
Producto obtenido
</label>


<input
id="productoTransformacion"
placeholder="Pasta de cacao / Chocolate"
value="${registro?.producto || ""}">


<label>
Materia prima utilizada (kg)
</label>

<input
type="number"
id="materiaPrimaTransformacion"
placeholder="Ejemplo 30"
value="${registro?.materiaPrima || ""}">


<label>
Cantidad producida (kg)
</label>


<input
type="number"
id="cantidadTransformacion"
value="${registro?.cantidad || ""}">



<label>
Fecha proceso
</label>


<input
type="date"
id="fechaTransformacion"
value="${registro?.fecha || ""}">



<label>
Estado
</label>


<select id="estadoTransformacion">

<option value="Procesando">
🟡 Procesando
</option>

<option value="Finalizado">
🟢 Finalizado
</option>

<option value="Almacenado">
🔵 Almacenado
</option>

</select>



<button
class="btn-mini"
id="guardarTransformacion">

Guardar proceso

</button>


</div>


`;



document
.getElementById("guardarTransformacion")
.onclick=
()=>guardarTransformacion(registro?.id);



}

function guardarTransformacion(id){



const idLote =
document.getElementById("loteTransformacion").value;


const loteOrigen =
AGRIGIS_DB.primario.find(
p=>String(p.id)===String(idLote)
);


if(!loteOrigen){

alert("No existe el lote seleccionado");

return;

}


// v2: se descuenta la MATERIA PRIMA usada (antes: la cantidad producida).
const cantidadUsada =
Number(
document.getElementById("materiaPrimaTransformacion").value
) || Number(
document.getElementById("cantidadTransformacion").value
);


// v2: al editar, se devuelve primero lo descontado por la versión anterior
// (antes se descontaba dos veces).
const previo = id
? AGRIGIS_DB.transformacion.find(x=>String(x.id)===String(id))
: null;

let _devuelto = null;
if(previo){
const lotePrevio =
AGRIGIS_DB.primario.find(p=>String(p.id)===String(previo.loteId)) ||
AGRIGIS_DB.primario.find(p=>p.lote===previo.lote);
if(lotePrevio){
_devuelto = { lote: lotePrevio, kg: Number(previo.usado ?? previo.cantidad ?? 0) };
lotePrevio.disponible =
Number(lotePrevio.disponible||0) +
Number(previo.usado ?? previo.cantidad ?? 0);
}
}


if(cantidadUsada > loteOrigen.disponible){

// Se revierte la devolución: el registro anterior sigue vigente.
if(_devuelto){ _devuelto.lote.disponible -= _devuelto.kg; }

alert("No hay suficiente cantidad disponible en el lote");

return;

}



const registro={


id:
id || Date.now(),


lote:
loteOrigen.lote,

loteId:
loteOrigen.id,

usado:
cantidadUsada,


loteProducto:
document.getElementById("loteProductoTransformacion").value,


producto:
document.getElementById("productoTransformacion").value,


cantidad:
Number(
document.getElementById("cantidadTransformacion").value
),
materiaPrima:
Number(
document.getElementById("materiaPrimaTransformacion").value
),

rendimiento:
(
Number(
document.getElementById("cantidadTransformacion").value
) /
Number(
document.getElementById("materiaPrimaTransformacion").value
)
*100
).toFixed(2),

fecha:
document.getElementById("fechaTransformacion").value,


estado:
document.getElementById("estadoTransformacion").value,


fechaRegistro:
new Date().toISOString()


};



if(id){


const index =
AGRIGIS_DB.transformacion.findIndex(
x=>String(x.id)===String(id)
);


if(index!==-1) AGRIGIS_DB.transformacion[index]=registro;
else AGRIGIS_DB.transformacion.push(registro);


}

else{

AGRIGIS_DB.transformacion.push(registro);

}


loteOrigen.disponible -= cantidadUsada;



if(
document.getElementById("estadoTransformacion").value==="Almacenado"
){

// v2: un producto terminado por proceso (antes se duplicaba al editar).
AGRIGIS_DB.productosTerminados =
AGRIGIS_DB.productosTerminados.filter(
pt=>String(pt.transformacionId)!==String(registro.id)
);

AGRIGIS_DB.productosTerminados.push({

id:
Date.now(),

transformacionId:
registro.id,

loteOrigen:
loteOrigen.lote,

loteProducto:
document.getElementById("loteProductoTransformacion").value,

producto:
document.getElementById("productoTransformacion").value,

cantidad:
Number(
document.getElementById("cantidadTransformacion").value
),

fecha:
document.getElementById("fechaTransformacion").value,

estado:
"Disponible",

fechaRegistro:
new Date().toISOString()

});

}



guardarDB();


renderTransformacion(
document.getElementById("tabContent")
);


}


function editarTransformacion(id){


const t =
AGRIGIS_DB.transformacion.find(
x=>String(x.id)===String(id)
);


mostrarFormularioTransformacion(t);


}



function eliminarTransformacion(id){


if(confirm("¿Enviar proceso a la papelera?")){


moverAPapelera("transformacion", id);


renderTransformacion(
document.getElementById("tabContent")
);


}


}
function estadoTransformacion(estado){

    if(estado==="Procesando"){
        return "🟡 Procesando";
    }

    if(estado==="Finalizado"){
        return "🟢 Finalizado";
    }

    if(estado==="Almacenado"){
        return "🔵 Almacenado";
    }

    return estado;

}