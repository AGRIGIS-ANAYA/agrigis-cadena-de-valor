/* ======================================
   AGRIGIS ADMIN PRODUCTOS TERMINADOS
====================================== */


console.log(
"AGRIGIS ADMIN PRODUCTOS TERMINADOS cargado"
);



function renderProductosTerminados(contenedor){


const productos =
AGRIGIS_DB.productosTerminados || [];



contenedor.innerHTML=`


<section>


<h3>
Productos Terminados
</h3>


<div class="card">


<table>


<thead>

<tr>

<th>
Lote
</th>

<th>
Producto
</th>

<th>
Cantidad kg
</th>

<th>
Fecha
</th>

<th>
Estado
</th>

</tr>

</thead>


<tbody>


${
productos.length

?

productos.map(p=>`

<tr>

<td>
${p.loteProducto}
</td>


<td>
${p.producto}
</td>


<td>
${p.cantidad}
</td>


<td>
${p.fecha}
</td>


<td>
${p.estado}
</td>


</tr>


`).join("")


:

`

<tr>

<td colspan="5">
No existen productos terminados
</td>

</tr>

`

}


</tbody>


</table>


</div>


</section>


`;



}