/* ======================================
   AGRIGIS ROLES
====================================== */

console.log("AGRIGIS ROLES cargado");

const Roles = {

    async obtenerTodos(){

        return await DB.select("agrigis_roles");

    },

    async guardar(datos){

        return await DB.insert(
            "agrigis_roles",
            datos
        );

    },

    async actualizar(id, datos){

        return await DB.update(
            "agrigis_roles",
            id,
            datos
        );

    },

    async eliminar(id){

        return await DB.delete(
            "agrigis_roles",
            id
        );

    }

};

window.Roles = Roles;
