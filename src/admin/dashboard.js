/* =====================================
   AGRIGIS ADMIN DASHBOARD CORE
===================================== */

console.log("AGRIGIS ADMIN DASHBOARD cargado");


async function cargarDashboard(){

    const panel = document.getElementById("dashboardWrap");

    if(!panel){
        console.log("Panel dashboard no encontrado");
        return;
    }


    console.log("Administrador General listo");


    if(window.Entities){

        const datos = await Entities.cargar();

        console.log(
            "AGRIGIS DATOS CARGADOS:",
            datos
        );

    }else{

        console.log(
            "Entities todavía no disponible"
        );

    }

}


cargarDashboard();