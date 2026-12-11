/* ======================================
   AGRIGIS DATABASE API
   Núcleo de acceso a Supabase
====================================== */

const DB = {

    sb: window.sb || null,

    init(client){

        this.sb = client;

        console.log("AGRIGIS DB conectado");

    },

    async select(tabla){

        const {data,error} =
            await this.sb
                .from(tabla)
                .select("*");

        if(error){

            console.error(error);

            return [];

        }

        return data;

    },

    async insert(tabla,obj){

        const {data,error} =
            await this.sb
                .from(tabla)
                .insert(obj)
                .select();

        if(error){

            console.error(error);

            return null;

        }

        return data;

    },

    async update(tabla,id,obj){

        const {data,error} =
            await this.sb
                .from(tabla)
                .update(obj)
                .eq("id",id)
                .select();

        if(error){

            console.error(error);

            return null;

        }

        return data;

    },

    async delete(tabla,id){

        const {error} =
            await this.sb
                .from(tabla)
                .delete()
                .eq("id",id);

        if(error){

            console.error(error);

            return false;

        }

        return true;

    }

};

window.DB = DB;

console.log("database.js cargado");