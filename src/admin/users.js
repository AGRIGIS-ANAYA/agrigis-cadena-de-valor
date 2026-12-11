/* ======================================
   AGRIGIS USERS
   Gestión de usuarios
====================================== */

console.log("AGRIGIS USERS cargado");

const Users = {

    async obtenerTodos(){

        return await DB.select("agrigis_perfiles");

    },

    async obtenerAdmins(){

        const lista = await DB.select("agrigis_perfiles");

        return lista.filter(u => u.is_admin);

    },

    async obtenerAgricultores(){

        const lista = await DB.select("agrigis_perfiles");

        return lista.filter(u => !u.is_admin);

    },

    async buscarPorPredio(predio){

        const lista = await DB.select("agrigis_perfiles");

        return lista.find(
            x => x.predio === predio
        );

    }

};

window.Users = Users;