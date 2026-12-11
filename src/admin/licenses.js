/* ======================================
   AGRIGIS LICENSES
   Gestión de licencias
====================================== */

console.log("AGRIGIS LICENSES cargado");

const Licenses = {

    async obtenerTodas(){

        return await DB.select("agrigis_licencias");

    },


    async buscarPorUsuario(usuario_id){

        const lista = await DB.select("agrigis_licencias");

        return lista.find(
            x => x.usuario_id === usuario_id
        );

    },


    async guardar(datos){

        return await DB.insert(
            "agrigis_licencias",
            datos
        );

    },


    async actualizar(id, datos){

        return await DB.update(
            "agrigis_licencias",
            id,
            datos
        );

    },


    async eliminar(id){

        return await DB.delete(
            "agrigis_licencias",
            id
        );

    }

};


window.Licenses = Licenses;