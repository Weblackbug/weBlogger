/* ==========================================================================
   weBlogger - catalogo de efectos para webs (modo web)
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )

   WB.efectos guarda la lista de efectos de web/wb-efectos.css (clases wbfx-*)
   y abre un selector con buscador, categorias y miniaturas animadas.
   Las miniaturas solo se mueven al pasar el raton (o la elegida), para que
   cientos de ellas no carguen el editor.
   ========================================================================== */
(function () {
  'use strict';

  var WB = window.WB = window.WB || {};

  var CATS = [{"id": "aparecer", "name": "Aparecer"}, {"id": "deslizar", "name": "Deslizar"}, {"id": "zoom", "name": "Zoom"}, {"id": "girar", "name": "Girar y voltear"}, {"id": "revelar", "name": "Revelar"}, {"id": "rebotes", "name": "Rebotes"}, {"id": "atencion", "name": "Atención"}, {"id": "bucles", "name": "Bucles"}, {"id": "raton", "name": "Al pasar el ratón"}, {"id": "texto", "name": "Texto"}, {"id": "fondos", "name": "Fondos animados"}, {"id": "bordes", "name": "Bordes y sombras"}, {"id": "tresd", "name": "3D"}, {"id": "scroll", "name": "Al desplazar"}];
  var KINDS = ["entrada", "scroll", "bucle", "hover", "texto", "fondo"];
  var ANIMS = ["una", "siempre", "fija", "raton"];
  var VARS = [["wbfx-muy-rapido", "Muy rápido", "Velocidad"], ["wbfx-rapido", "Rápido", "Velocidad"], ["wbfx-lento", "Lento", "Velocidad"], ["wbfx-muy-lento", "Muy lento", "Velocidad"], ["wbfx-retraso-1", "Esperar 0,2 s", "Retraso"], ["wbfx-retraso-2", "Esperar 0,4 s", "Retraso"], ["wbfx-retraso-3", "Esperar 0,6 s", "Retraso"], ["wbfx-retraso-4", "Esperar 0,8 s", "Retraso"], ["wbfx-retraso-5", "Esperar 1 s", "Retraso"], ["wbfx-x2", "Dos veces", "Repetición"], ["wbfx-x3", "Tres veces", "Repetición"], ["wbfx-bucle", "Sin parar", "Repetición"], ["wbfx-alterno", "Ida y vuelta", "Repetición"], ["wbfx-suave", "Suave", "Intensidad"], ["wbfx-fuerte", "Fuerte", "Intensidad"], ["wbfx-curva-lineal", "Constante", "Curva"], ["wbfx-curva-suave", "Suave al empezar y acabar", "Curva"], ["wbfx-curva-elastica", "Con rebote al final", "Curva"], ["wbfx-scroll", "Al aparecer en pantalla", "Cuándo"], ["wbfx-repetir", "Cada vez que aparece", "Cuándo"], ["wbfx-hover", "Solo al pasar el ratón", "Cuándo"]];
  var DATA = [
    ["aparecer","Aparecer (fundido)",0,0,0,0],
    ["aparecer-abajo-corto","Aparecer desde abajo (corto)",0,0,0,0],
    ["aparecer-abajo","Aparecer desde abajo",0,0,0,0],
    ["aparecer-abajo-lejos","Aparecer desde abajo (lejos)",0,0,0,0],
    ["aparecer-arriba-corto","Aparecer desde arriba (corto)",0,0,0,0],
    ["aparecer-arriba","Aparecer desde arriba",0,0,0,0],
    ["aparecer-arriba-lejos","Aparecer desde arriba (lejos)",0,0,0,0],
    ["aparecer-izquierda-corto","Aparecer desde la izquierda (corto)",0,0,0,0],
    ["aparecer-izquierda","Aparecer desde la izquierda",0,0,0,0],
    ["aparecer-izquierda-lejos","Aparecer desde la izquierda (lejos)",0,0,0,0],
    ["aparecer-derecha-corto","Aparecer desde la derecha (corto)",0,0,0,0],
    ["aparecer-derecha","Aparecer desde la derecha",0,0,0,0],
    ["aparecer-derecha-lejos","Aparecer desde la derecha (lejos)",0,0,0,0],
    ["aparecer-abajo-izquierda-corto","Aparecer desde abajo a la izquierda (corto)",0,0,0,0],
    ["aparecer-abajo-izquierda","Aparecer desde abajo a la izquierda",0,0,0,0],
    ["aparecer-abajo-izquierda-lejos","Aparecer desde abajo a la izquierda (lejos)",0,0,0,0],
    ["aparecer-abajo-derecha-corto","Aparecer desde abajo a la derecha (corto)",0,0,0,0],
    ["aparecer-abajo-derecha","Aparecer desde abajo a la derecha",0,0,0,0],
    ["aparecer-abajo-derecha-lejos","Aparecer desde abajo a la derecha (lejos)",0,0,0,0],
    ["aparecer-arriba-izquierda-corto","Aparecer desde arriba a la izquierda (corto)",0,0,0,0],
    ["aparecer-arriba-izquierda","Aparecer desde arriba a la izquierda",0,0,0,0],
    ["aparecer-arriba-izquierda-lejos","Aparecer desde arriba a la izquierda (lejos)",0,0,0,0],
    ["aparecer-arriba-derecha-corto","Aparecer desde arriba a la derecha (corto)",0,0,0,0],
    ["aparecer-arriba-derecha","Aparecer desde arriba a la derecha",0,0,0,0],
    ["aparecer-arriba-derecha-lejos","Aparecer desde arriba a la derecha (lejos)",0,0,0,0],
    ["desenfoque","Desenfoque a nítido",0,0,0,0],
    ["desenfoque-abajo","Desenfoque a nítido desde abajo",0,0,0,0],
    ["desenfoque-arriba","Desenfoque a nítido desde arriba",0,0,0,0],
    ["desenfoque-izquierda","Desenfoque a nítido desde la izquierda",0,0,0,0],
    ["desenfoque-derecha","Desenfoque a nítido desde la derecha",0,0,0,0],
    ["aparecer-flotando","Aparecer flotando",0,0,0,0],
    ["aparecer-brillo","Aparecer desde un destello",0,0,0,0],
    ["aparecer-gris","Pasar de gris a color",0,0,0,0],
    ["aparecer-sepia","Pasar de foto antigua a color",0,0,0,0],
    ["aparecer-saturado","Aparecer saturado",0,0,0,0],
    ["deslizar-abajo","Deslizar desde abajo",1,0,0,0],
    ["deslizar-abajo-lejos","Deslizar desde abajo (lejos)",1,0,0,0],
    ["deslizar-arriba","Deslizar desde arriba",1,0,0,0],
    ["deslizar-arriba-lejos","Deslizar desde arriba (lejos)",1,0,0,0],
    ["deslizar-izquierda","Deslizar desde la izquierda",1,0,0,0],
    ["deslizar-izquierda-lejos","Deslizar desde la izquierda (lejos)",1,0,0,0],
    ["deslizar-derecha","Deslizar desde la derecha",1,0,0,0],
    ["deslizar-derecha-lejos","Deslizar desde la derecha (lejos)",1,0,0,0],
    ["deslizar-abajo-izquierda","Deslizar desde abajo a la izquierda",1,0,0,0],
    ["deslizar-abajo-izquierda-lejos","Deslizar desde abajo a la izquierda (lejos)",1,0,0,0],
    ["deslizar-abajo-derecha","Deslizar desde abajo a la derecha",1,0,0,0],
    ["deslizar-abajo-derecha-lejos","Deslizar desde abajo a la derecha (lejos)",1,0,0,0],
    ["deslizar-arriba-izquierda","Deslizar desde arriba a la izquierda",1,0,0,0],
    ["deslizar-arriba-izquierda-lejos","Deslizar desde arriba a la izquierda (lejos)",1,0,0,0],
    ["deslizar-arriba-derecha","Deslizar desde arriba a la derecha",1,0,0,0],
    ["deslizar-arriba-derecha-lejos","Deslizar desde arriba a la derecha (lejos)",1,0,0,0],
    ["veloz-izquierda","Entrada veloz desde la izquierda",1,0,0,0],
    ["veloz-derecha","Entrada veloz desde la derecha",1,0,0,0],
    ["estela-izquierda","Deslizar estirado desde la izquierda",1,0,0,0],
    ["estela-derecha","Deslizar estirado desde la derecha",1,0,0,0],
    ["inclinado-abajo","Deslizar inclinado desde abajo",1,0,0,0],
    ["inclinado-arriba","Deslizar inclinado desde arriba",1,0,0,0],
    ["ampliar-punto","Ampliar desde un punto",2,0,0,0],
    ["ampliar-fuerte","Ampliar fuerte",2,0,0,0],
    ["ampliar","Ampliar",2,0,0,0],
    ["ampliar-suave","Ampliar suave",2,0,0,0],
    ["reducir-suave","Reducir suave",2,0,0,0],
    ["reducir","Reducir",2,0,0,0],
    ["reducir-fuerte","Reducir desde muy cerca",2,0,0,0],
    ["ampliar-abajo","Ampliar desde abajo",2,0,0,0],
    ["reducir-abajo","Reducir desde abajo",2,0,0,0],
    ["ampliar-arriba","Ampliar desde arriba",2,0,0,0],
    ["reducir-arriba","Reducir desde arriba",2,0,0,0],
    ["ampliar-izquierda","Ampliar desde la izquierda",2,0,0,0],
    ["reducir-izquierda","Reducir desde la izquierda",2,0,0,0],
    ["ampliar-derecha","Ampliar desde la derecha",2,0,0,0],
    ["reducir-derecha","Reducir desde la derecha",2,0,0,0],
    ["ampliar-desenfoque","Ampliar con desenfoque",2,0,0,0],
    ["reducir-desenfoque","Reducir con desenfoque",2,0,0,0],
    ["estirar-h","Estirar en horizontal",2,0,0,0],
    ["estirar-h-izquierda","Estirar desde la izquierda",2,0,0,0],
    ["estirar-h-derecha","Estirar desde la derecha",2,0,0,0],
    ["estirar-v","Estirar en vertical",2,0,0,0],
    ["estirar-v-arriba","Desplegar desde arriba",2,0,0,0],
    ["estirar-v-abajo","Desplegar desde abajo",2,0,0,0],
    ["aplastado","Aparecer aplastado",2,0,0,0],
    ["girar-90","Girar ¼ de vuelta al entrar",3,0,0,0],
    ["girar-90-inverso","Girar ¼ de vuelta al entrar (antihorario)",3,0,0,0],
    ["girar-180","Girar media vuelta al entrar",3,0,0,0],
    ["girar-180-inverso","Girar media vuelta al entrar (antihorario)",3,0,0,0],
    ["girar-360","Girar una vuelta al entrar",3,0,0,0],
    ["girar-360-inverso","Girar una vuelta al entrar (antihorario)",3,0,0,0],
    ["girar-esquina-arriba-izquierda","Girar desde la esquina superior izquierda",3,0,0,0],
    ["girar-esquina-arriba-izquierda-2","Girar desde la esquina superior izquierda (al otro lado)",3,0,0,0],
    ["girar-esquina-arriba-derecha","Girar desde la esquina superior derecha",3,0,0,0],
    ["girar-esquina-arriba-derecha-2","Girar desde la esquina superior derecha (al otro lado)",3,0,0,0],
    ["girar-esquina-abajo-izquierda","Girar desde la esquina inferior izquierda",3,0,0,0],
    ["girar-esquina-abajo-izquierda-2","Girar desde la esquina inferior izquierda (al otro lado)",3,0,0,0],
    ["girar-esquina-abajo-derecha","Girar desde la esquina inferior derecha",3,0,0,0],
    ["girar-esquina-abajo-derecha-2","Girar desde la esquina inferior derecha (al otro lado)",3,0,0,0],
    ["rodar-izquierda","Rodar desde la izquierda",3,0,0,0],
    ["rodar-derecha","Rodar desde la derecha",3,0,0,0],
    ["girar-ampliar","Girar y ampliar",3,0,0,0],
    ["remolino","Remolino",3,0,0,0],
    ["espiral","Espiral",3,0,0,0],
    ["girar-desenfoque","Girar con desenfoque",3,0,0,0],
    ["voltear-plano-h","Voltear plano (horizontal)",3,0,0,0],
    ["voltear-plano-v","Voltear plano (vertical)",3,0,0,0],
    ["girar-leve-abajo","Girar leve desde abajo",3,0,0,0],
    ["girar-leve-arriba","Girar leve desde arriba",3,0,0,0],
    ["revelar-izquierda","Revelar desde la izquierda",4,0,0,0],
    ["revelar-derecha","Revelar desde la derecha",4,0,0,0],
    ["revelar-arriba","Revelar desde arriba",4,0,0,0],
    ["revelar-abajo","Revelar desde abajo",4,0,0,0],
    ["revelar-centro-h","Abrir desde el centro (horizontal)",4,0,0,0],
    ["revelar-centro-v","Abrir desde el centro (vertical)",4,0,0,0],
    ["revelar-esquina","Revelar desde la esquina superior izquierda",4,0,0,0],
    ["revelar-esquina-2","Revelar desde la esquina inferior derecha",4,0,0,0],
    ["revelar-circulo","Revelar en círculo",4,0,0,0],
    ["revelar-circulo-esquina","Círculo desde la esquina",4,0,0,0],
    ["revelar-rombo","Revelar en rombo",4,0,0,0],
    ["revelar-subiendo","Revelar subiendo",4,0,0,0],
    ["revelar-bajando","Revelar bajando",4,0,0,0],
    ["rebotar-abajo-suave","Rebotar desde abajo (suave)",5,0,0,0],
    ["rebotar-abajo","Rebotar desde abajo",5,0,0,0],
    ["rebotar-abajo-fuerte","Rebotar desde abajo (fuerte)",5,0,0,0],
    ["rebotar-arriba-suave","Rebotar desde arriba (suave)",5,0,0,0],
    ["rebotar-arriba","Rebotar desde arriba",5,0,0,0],
    ["rebotar-arriba-fuerte","Rebotar desde arriba (fuerte)",5,0,0,0],
    ["rebotar-izquierda-suave","Rebotar desde la izquierda (suave)",5,0,0,0],
    ["rebotar-izquierda","Rebotar desde la izquierda",5,0,0,0],
    ["rebotar-izquierda-fuerte","Rebotar desde la izquierda (fuerte)",5,0,0,0],
    ["rebotar-derecha-suave","Rebotar desde la derecha (suave)",5,0,0,0],
    ["rebotar-derecha","Rebotar desde la derecha",5,0,0,0],
    ["rebotar-derecha-fuerte","Rebotar desde la derecha (fuerte)",5,0,0,0],
    ["rebotar-zoom-suave","Rebotar al ampliar (suave)",5,0,0,0],
    ["rebotar-zoom","Rebotar al ampliar",5,0,0,0],
    ["rebotar-zoom-fuerte","Rebotar al ampliar (fuerte)",5,0,0,0],
    ["elastico-abajo","Elástico desde abajo",5,0,0,0],
    ["elastico-arriba","Elástico desde arriba",5,0,0,0],
    ["elastico-izquierda","Elástico desde la izquierda",5,0,0,0],
    ["elastico-derecha","Elástico desde la derecha",5,0,0,0],
    ["elastico-zoom","Elástico al ampliar",5,0,0,0],
    ["muelle-h","Muelle horizontal",5,0,0,0],
    ["muelle-v","Muelle vertical",5,0,0,0],
    ["caer-rebotar","Caer y rebotar",5,0,0,0],
    ["pulso-suave","Pulso suave",6,0,0,0],
    ["pulso","Pulso",6,0,0,0],
    ["pulso-fuerte","Pulso fuerte",6,0,0,0],
    ["latido-suave","Latido suave",6,0,0,0],
    ["latido","Latido",6,0,0,0],
    ["latido-fuerte","Latido fuerte",6,0,0,0],
    ["temblor-suave","Temblor suave",6,0,0,0],
    ["temblor","Temblor",6,0,0,0],
    ["temblor-fuerte","Temblor fuerte",6,0,0,0],
    ["temblor-v-suave","Temblor vertical suave",6,0,0,0],
    ["temblor-v","Temblor vertical",6,0,0,0],
    ["temblor-v-fuerte","Temblor vertical fuerte",6,0,0,0],
    ["negar-suave","Negar con la cabeza suave",6,0,0,0],
    ["negar","Negar con la cabeza",6,0,0,0],
    ["negar-fuerte","Negar con la cabeza fuerte",6,0,0,0],
    ["asentir-suave","Asentir suave",6,0,0,0],
    ["asentir","Asentir",6,0,0,0],
    ["asentir-fuerte","Asentir fuerte",6,0,0,0],
    ["tambaleo-suave","Tambaleo suave",6,0,0,0],
    ["tambaleo","Tambaleo",6,0,0,0],
    ["tambaleo-fuerte","Tambaleo fuerte",6,0,0,0],
    ["gelatina-suave","Gelatina suave",6,0,0,0],
    ["gelatina","Gelatina",6,0,0,0],
    ["gelatina-fuerte","Gelatina fuerte",6,0,0,0],
    ["goma-suave","Goma elástica suave",6,0,0,0],
    ["goma","Goma elástica",6,0,0,0],
    ["goma-fuerte","Goma elástica fuerte",6,0,0,0],
    ["tada-suave","Tachán suave",6,0,0,0],
    ["tada","Tachán",6,0,0,0],
    ["tada-fuerte","Tachán fuerte",6,0,0,0],
    ["balanceo-suave","Balanceo colgado suave",6,0,0,0],
    ["balanceo","Balanceo colgado",6,0,0,0],
    ["balanceo-fuerte","Balanceo colgado fuerte",6,0,0,0],
    ["destello-suave","Destello suave",6,0,0,0],
    ["destello","Destello",6,0,0,0],
    ["destello-fuerte","Destello fuerte",6,0,0,0],
    ["saltito-suave","Saltito suave",6,0,0,0],
    ["saltito","Saltito",6,0,0,0],
    ["saltito-fuerte","Saltito fuerte",6,0,0,0],
    ["vibrar-suave","Vibrar suave",6,0,0,0],
    ["vibrar","Vibrar",6,0,0,0],
    ["vibrar-fuerte","Vibrar fuerte",6,0,0,0],
    ["campana-suave","Campana suave",6,0,0,0],
    ["campana","Campana",6,0,0,0],
    ["campana-fuerte","Campana fuerte",6,0,0,0],
    ["meneo-suave","Meneo suave",6,0,0,0],
    ["meneo","Meneo",6,0,0,0],
    ["meneo-fuerte","Meneo fuerte",6,0,0,0],
    ["aplastar-suave","Aplastar y estirar suave",6,0,0,0],
    ["aplastar","Aplastar y estirar",6,0,0,0],
    ["aplastar-fuerte","Aplastar y estirar fuerte",6,0,0,0],
    ["golpe-suave","Golpe suave",6,0,0,0],
    ["golpe","Golpe",6,0,0,0],
    ["golpe-fuerte","Golpe fuerte",6,0,0,0],
    ["flotar-suave","Flotar suave",7,2,1,0],
    ["flotar","Flotar",7,2,1,0],
    ["flotar-fuerte","Flotar fuerte",7,2,1,0],
    ["flotar-h","Flotar en horizontal",7,2,1,0],
    ["flotar-h-fuerte","Flotar en horizontal fuerte",7,2,1,0],
    ["flotar-diagonal","Flotar en diagonal",7,2,1,0],
    ["flotar-diagonal-2","Flotar en diagonal (al otro lado)",7,2,1,0],
    ["flotar-girando","Flotar girando",7,2,1,0],
    ["respirar-suave","Respirar suave",7,2,1,0],
    ["respirar","Respirar",7,2,1,0],
    ["respirar-fuerte","Respirar fuerte",7,2,1,0],
    ["estirarse","Estirarse",7,2,1,0],
    ["latido-continuo","Latido continuo",7,2,1,0],
    ["latido-rapido","Latido rápido",7,2,1,0],
    ["pulso-continuo","Pulso continuo",7,2,1,0],
    ["pendulo-suave","Péndulo suave",7,2,1,0],
    ["pendulo","Péndulo",7,2,1,0],
    ["pendulo-fuerte","Péndulo fuerte",7,2,1,0],
    ["mecerse","Mecerse",7,2,1,0],
    ["mecerse-fuerte","Mecerse fuerte",7,2,1,0],
    ["balancin","Balancín",7,2,1,0],
    ["balancin-fuerte","Balancín fuerte",7,2,1,0],
    ["girar-siempre-lento","Girar sin parar lento",7,2,1,0],
    ["girar-siempre-inverso-lento","Girar sin parar lento (antihorario)",7,2,1,0],
    ["girar-siempre","Girar sin parar",7,2,1,0],
    ["girar-siempre-inverso","Girar sin parar (antihorario)",7,2,1,0],
    ["girar-siempre-rapido","Girar sin parar rápido",7,2,1,0],
    ["girar-siempre-inverso-rapido","Girar sin parar rápido (antihorario)",7,2,1,0],
    ["orbita-pequena","Órbita pequeña",7,2,1,0],
    ["orbita","Órbita",7,2,1,0],
    ["orbita-grande","Órbita grande",7,2,1,0],
    ["ocho","Dibujar un ocho",7,2,1,0],
    ["ocho-grande","Dibujar un ocho grande",7,2,1,0],
    ["deriva","A la deriva",7,2,1,0],
    ["deriva-fuerte","A la deriva (amplio)",7,2,1,0],
    ["parpadeo-suave","Parpadeo suave",7,2,1,0],
    ["parpadeo","Parpadeo",7,2,1,0],
    ["pelota","Pelota que bota",7,2,1,0],
    ["pelota-alta","Pelota que bota alto",7,2,1,0],
    ["vibrar-siempre","Vibrar sin parar",7,2,1,0],
    ["gelatina-siempre","Gelatina sin parar",7,2,1,0],
    ["brillo-pulsante","Brillo pulsante",7,2,1,0],
    ["gris-y-color","De color a gris y vuelta",7,2,1,0],
    ["desenfoque-respira","Desenfoque que respira",7,2,1,0],
    ["arcoiris-filtro","Colores cambiantes",7,2,1,0],
    ["arcoiris-filtro-rapido","Colores cambiantes rápido",7,2,1,0],
    ["vez-temblor","Temblor de vez en cuando",7,2,1,0],
    ["vez-pulso","Pulso de vez en cuando",7,2,1,0],
    ["vez-saltito","Saltito de vez en cuando",7,2,1,0],
    ["vez-campana","Campana de vez en cuando",7,2,1,0],
    ["vez-tada","Tachán de vez en cuando",7,2,1,0],
    ["vez-gelatina","Gelatina de vez en cuando",7,2,1,0],
    ["vez-giro","Vuelta de vez en cuando",7,2,1,0],
    ["vez-latido","Latido de vez en cuando",7,2,1,0],
    ["h-crecer-suave","Crecer un poco",8,3,3,0],
    ["h-crecer","Crecer",8,3,3,0],
    ["h-crecer-fuerte","Crecer mucho",8,3,3,0],
    ["h-encoger","Encoger",8,3,3,0],
    ["h-encoger-fuerte","Encoger mucho",8,3,3,0],
    ["h-elevar","Elevar",8,3,3,0],
    ["h-elevar-sombra","Elevar con sombra",8,3,3,0],
    ["h-hundir","Hundir",8,3,3,0],
    ["h-empujar-derecha","Empujar a la derecha",8,3,3,0],
    ["h-empujar-izquierda","Empujar a la izquierda",8,3,3,0],
    ["h-inclinar-izquierda","Inclinar a la izquierda",8,3,3,0],
    ["h-inclinar-derecha","Inclinar a la derecha",8,3,3,0],
    ["h-girar-vuelta","Dar una vuelta",8,3,3,0],
    ["h-crecer-girar","Crecer y girar",8,3,3,0],
    ["h-sesgar","Sesgar",8,3,3,0],
    ["h-brillo","Iluminar",8,3,3,0],
    ["h-oscurecer","Oscurecer",8,3,3,0],
    ["h-gris-a-color","De gris a color",8,3,3,0],
    ["h-enfocar","Enfocar",8,3,3,0],
    ["h-sepia-a-color","De sepia a color",8,3,3,0],
    ["h-saturar","Saturar colores",8,3,3,0],
    ["h-cambiar-tono","Cambiar de tono",8,3,3,0],
    ["h-negativo","Negativo",8,3,3,0],
    ["h-opaco","De transparente a opaco",8,3,3,0],
    ["h-transparentar","Transparentar",8,3,3,0],
    ["h-sombra","Sombra",8,3,3,0],
    ["h-sombra-color","Sombra de color",8,3,3,0],
    ["h-resplandor","Resplandor",8,3,3,0],
    ["h-anillo","Anillo",8,3,3,0],
    ["h-sombra-dura","Sombra dura",8,3,3,0],
    ["h-subrayar","Subrayar desde la izquierda",8,3,3,0],
    ["h-subrayar-centro","Subrayar desde el centro",8,3,3,0],
    ["h-subrayar-derecha","Subrayar desde la derecha",8,3,3,0],
    ["h-rellenar","Rellenar desde la izquierda",8,3,3,0],
    ["h-rellenar-abajo","Rellenar desde abajo",8,3,3,0],
    ["h-rellenar-centro","Rellenar desde el centro",8,3,3,0],
    ["h-espaciar","Separar letras",8,3,3,0],
    ["h-redondear","Redondear esquinas",8,3,3,0],
    ["ha-temblor","Temblar al pasar",8,3,3,0],
    ["ha-gelatina","Gelatina al pasar",8,3,3,0],
    ["ha-pulso","Latir al pasar",8,3,3,0],
    ["ha-latido","Corazón al pasar",8,3,3,0],
    ["ha-goma","Goma elástica al pasar",8,3,3,0],
    ["ha-tada","Tachán al pasar",8,3,3,0],
    ["ha-balanceo","Columpiarse al pasar",8,3,3,0],
    ["ha-saltito","Saltar al pasar",8,3,3,0],
    ["ha-girar","Girar al pasar",8,3,3,0],
    ["ha-campana","Sonar como campana al pasar",8,3,3,0],
    ["ha-flotar","Flotar mientras pasa",8,3,3,0],
    ["ha-vibrar","Vibrar mientras pasa",8,3,3,0],
    ["ha-meneo","Menearse al pasar",8,3,3,0],
    ["texto-arcoiris","Texto arcoíris en movimiento",9,4,1,0],
    ["texto-oro","Texto oro en movimiento",9,4,1,0],
    ["texto-plata","Texto plata en movimiento",9,4,1,0],
    ["texto-fuego","Texto fuego en movimiento",9,4,1,0],
    ["texto-oceano","Texto océano en movimiento",9,4,1,0],
    ["texto-atardecer","Texto atardecer en movimiento",9,4,1,0],
    ["texto-aurora","Texto aurora en movimiento",9,4,1,0],
    ["texto-neon","Texto neón en movimiento",9,4,1,0],
    ["texto-bosque","Texto bosque en movimiento",9,4,1,0],
    ["texto-caramelo","Texto caramelo en movimiento",9,4,1,0],
    ["texto-lava","Texto lava en movimiento",9,4,1,0],
    ["texto-hielo","Texto hielo en movimiento",9,4,1,0],
    ["texto-galaxia","Texto galaxia en movimiento",9,4,1,0],
    ["texto-pastel","Texto pastel en movimiento",9,4,1,0],
    ["texto-violeta","Texto violeta en movimiento",9,4,1,0],
    ["texto-menta","Texto menta en movimiento",9,4,1,0],
    ["texto-brillo","Brillo que recorre el texto",9,4,1,0],
    ["texto-brillo-oro","Brillo que recorre el texto dorado",9,4,1,0],
    ["texto-brillo-plata","Brillo que recorre el texto plateado",9,4,1,0],
    ["texto-brillo-violeta","Brillo que recorre el texto violeta",9,4,1,0],
    ["texto-brillo-azul","Brillo que recorre el texto azul",9,4,1,0],
    ["resplandor-blanco","Texto resplandeciente blanco",9,4,1,0],
    ["resplandor-azul","Texto resplandeciente azul",9,4,1,0],
    ["resplandor-cian","Texto resplandeciente cian",9,4,1,0],
    ["resplandor-verde","Texto resplandeciente verde",9,4,1,0],
    ["resplandor-rosa","Texto resplandeciente rosa",9,4,1,0],
    ["resplandor-violeta","Texto resplandeciente violeta",9,4,1,0],
    ["resplandor-oro","Texto resplandeciente dorado",9,4,1,0],
    ["resplandor-rojo","Texto resplandeciente rojo",9,4,1,0],
    ["neon-azul","Neón parpadeante azul",9,4,1,0],
    ["neon-cian","Neón parpadeante cian",9,4,1,0],
    ["neon-verde","Neón parpadeante verde",9,4,1,0],
    ["neon-rosa","Neón parpadeante rosa",9,4,1,0],
    ["neon-violeta","Neón parpadeante violeta",9,4,1,0],
    ["neon-oro","Neón parpadeante dorado",9,4,1,0],
    ["texto-hueco","Texto hueco (contorno)",9,4,2,0],
    ["texto-rellenar","Contorno que se rellena",9,4,0,0],
    ["sombra-larga","Sombra larga",9,4,2,0],
    ["sombra-retro","Sombra retro",9,4,2,0],
    ["texto-3d","Texto 3D",9,4,2,0],
    ["texto-relieve","Texto en relieve",9,4,2,0],
    ["texto-grabado","Texto grabado",9,4,2,0],
    ["sombra-gira-texto","Sombra que da vueltas al texto",9,4,1,0],
    ["glitch","Interferencia (glitch)",9,4,1,0],
    ["glitch-2","Interferencia magenta y verde",9,4,1,0],
    ["glitch-temblor","Interferencia con temblor",9,4,1,0],
    ["escribir","Máquina de escribir",9,4,0,1],
    ["escribir-bucle","Máquina de escribir (escribe y borra)",9,4,1,1,"wbfx-escribir wbfx-bucle"],
    ["contar","Contador de números",9,4,0,1],
    ["l-ola","Onda de letras",9,4,1,1,"wbfx-letras wbfx-l-ola"],
    ["l-salto","Letras que saltan al entrar",9,4,0,1,"wbfx-letras wbfx-l-salto"],
    ["l-aparecer","Letra a letra",9,4,0,1,"wbfx-letras wbfx-l-aparecer"],
    ["l-caer","Lluvia de letras",9,4,0,1,"wbfx-letras wbfx-l-caer"],
    ["l-girar","Letras que giran al entrar",9,4,0,1,"wbfx-letras wbfx-l-girar"],
    ["l-zoom","Letras que crecen al entrar",9,4,0,1,"wbfx-letras wbfx-l-zoom"],
    ["l-arcoiris","Letras arcoíris",9,4,1,1,"wbfx-letras wbfx-l-arcoiris"],
    ["l-nerviosas","Letras nerviosas",9,4,1,1,"wbfx-letras wbfx-l-nerviosas"],
    ["espaciado-respira","Letras que respiran",9,4,1,0],
    ["espaciado-juntar","Letras que se juntan",9,4,0,0],
    ["subrayado-vivo","Subrayado de colores en movimiento",9,4,1,0],
    ["marcador-amarillo","Resaltar con marcador amarillo",9,4,0,0],
    ["marcador-verde","Resaltar con marcador verde",9,4,0,0],
    ["marcador-rosa","Resaltar con marcador rosa",9,4,0,0],
    ["color-late","Color que late",9,4,1,0],
    ["fondo-arcoiris","Fondo arcoíris en movimiento",10,5,1,0],
    ["fondo-oro","Fondo oro en movimiento",10,5,1,0],
    ["fondo-plata","Fondo plata en movimiento",10,5,1,0],
    ["fondo-fuego","Fondo fuego en movimiento",10,5,1,0],
    ["fondo-oceano","Fondo océano en movimiento",10,5,1,0],
    ["fondo-atardecer","Fondo atardecer en movimiento",10,5,1,0],
    ["fondo-aurora","Fondo aurora en movimiento",10,5,1,0],
    ["fondo-neon","Fondo neón en movimiento",10,5,1,0],
    ["fondo-bosque","Fondo bosque en movimiento",10,5,1,0],
    ["fondo-caramelo","Fondo caramelo en movimiento",10,5,1,0],
    ["fondo-lava","Fondo lava en movimiento",10,5,1,0],
    ["fondo-hielo","Fondo hielo en movimiento",10,5,1,0],
    ["fondo-galaxia","Fondo galaxia en movimiento",10,5,1,0],
    ["fondo-pastel","Fondo pastel en movimiento",10,5,1,0],
    ["fondo-violeta","Fondo violeta en movimiento",10,5,1,0],
    ["fondo-menta","Fondo menta en movimiento",10,5,1,0],
    ["fondo-latido-violeta","Fondo radial que late violeta",10,5,1,0],
    ["fondo-latido-oceano","Fondo radial que late océano",10,5,1,0],
    ["fondo-latido-atardecer","Fondo radial que late atardecer",10,5,1,0],
    ["fondo-latido-noche","Fondo radial que late nocturno",10,5,1,0],
    ["rayas-gris","Rayas grises en movimiento",10,5,1,0],
    ["rayas-obras","Rayas de obras en movimiento",10,5,1,0],
    ["rayas-violeta","Rayas violetas en movimiento",10,5,1,0],
    ["rayas-azul","Rayas azules en movimiento",10,5,1,0],
    ["rayas-caramelo","Rayas de caramelo en movimiento",10,5,1,0],
    ["cuadros","Cuadros en movimiento",10,5,1,0],
    ["puntos","Puntos en movimiento",10,5,1,0],
    ["cuadricula","Cuadrícula retro",10,5,1,0],
    ["estrellas","Noche estrellada",10,5,1,0],
    ["brillo-recorre","Brillo que recorre",10,5,1,0],
    ["brillo-recorre-oro","Brillo dorado que recorre",10,5,1,0],
    ["esqueleto","Cargando (esqueleto)",10,5,1,0],
    ["aurora","Fondo aurora",10,5,1,0],
    ["aurora-violeta","Fondo aurora violeta",10,5,1,0],
    ["aurora-calida","Fondo aurora cálida",10,5,1,0],
    ["pulso-color-violeta","Color que cambia: violeta y rosa",10,5,1,0],
    ["pulso-color-mar","Color que cambia: azul y verde",10,5,1,0],
    ["pulso-color-fuego","Color que cambia: rojo y naranja",10,5,1,0],
    ["pulso-color-suave","Color que cambia: suave",10,5,1,0],
    ["cristal","Cristal",10,5,2,0],
    ["cristal-oscuro","Cristal oscuro",10,5,2,0],
    ["cristal-violeta","Cristal violeta",10,5,2,0],
    ["cristal-brillo","Cristal con brillo",10,5,1,0],
    ["giratorio","Degradado giratorio arcoíris",10,5,1,0],
    ["giratorio-violeta","Degradado giratorio violeta",10,5,1,0],
    ["giratorio-oceano","Degradado giratorio océano",10,5,1,0],
    ["aura-blanco","Resplandor pulsante blanco",11,2,1,0],
    ["aura-azul","Resplandor pulsante azul",11,2,1,0],
    ["aura-cian","Resplandor pulsante cian",11,2,1,0],
    ["aura-verde","Resplandor pulsante verde",11,2,1,0],
    ["aura-rosa","Resplandor pulsante rosa",11,2,1,0],
    ["aura-violeta","Resplandor pulsante violeta",11,2,1,0],
    ["aura-oro","Resplandor pulsante dorado",11,2,1,0],
    ["aura-rojo","Resplandor pulsante rojo",11,2,1,0],
    ["onda-azul","Onda expansiva azul",11,2,1,0],
    ["onda-cian","Onda expansiva cian",11,2,1,0],
    ["onda-verde","Onda expansiva verde",11,2,1,0],
    ["onda-rosa","Onda expansiva rosa",11,2,1,0],
    ["onda-violeta","Onda expansiva violeta",11,2,1,0],
    ["onda-oro","Onda expansiva dorado",11,2,1,0],
    ["sombra-respira","Sombra que respira",11,2,1,0],
    ["sombra-flotante","Flotar con sombra",11,2,1,0],
    ["borde-color","Borde que cambia de color",11,2,1,0],
    ["borde-color-2","Borde que cambia de azul a verde",11,2,1,0],
    ["borde-parpadea","Borde que parpadea",11,2,1,0],
    ["borde-arcoiris","Borde arcoíris",11,2,1,0],
    ["contorno-onda-violeta","Contorno que se expande violeta",11,2,1,0],
    ["contorno-onda-azul","Contorno que se expande azul",11,2,1,0],
    ["contorno-onda-verde","Contorno que se expande verde",11,2,1,0],
    ["caja-neon-cian","Caja de neón cian",11,2,1,0],
    ["caja-neon-rosa","Caja de neón rosa",11,2,1,0],
    ["caja-neon-verde","Caja de neón verde",11,2,1,0],
    ["caja-neon-violeta","Caja de neón violeta",11,2,1,0],
    ["forma-liquida","Forma líquida",11,2,1,0],
    ["forma-liquida-rapida","Forma líquida rápida",11,2,1,0],
    ["esquinas-respiran","Esquinas que respiran",11,2,1,0],
    ["sombra-gira","Sombra que da vueltas",11,2,1,0],
    ["sombra-capas","Sombra en capas",11,5,2,0],
    ["sombra-larga-caja","Sombra larga de caja",11,5,2,0],
    ["voltear-x","Voltear en 3D desde arriba",12,0,0,0],
    ["voltear-x-inverso","Voltear en 3D desde abajo",12,0,0,0],
    ["voltear-y","Voltear en 3D desde la izquierda",12,0,0,0],
    ["voltear-y-inverso","Voltear en 3D desde la derecha",12,0,0,0],
    ["puerta-izquierda","Abrir como puerta (izquierda)",12,0,0,0],
    ["puerta-derecha","Abrir como puerta (derecha)",12,0,0,0],
    ["persiana-arriba","Bajar como persiana",12,0,0,0],
    ["persiana-abajo","Levantar como tapa",12,0,0,0],
    ["voltear-rebote-x","Voltear con rebote (horizontal)",12,0,0,0],
    ["voltear-rebote-y","Voltear con rebote (vertical)",12,0,0,0],
    ["caer-perspectiva","Caer en perspectiva",12,0,0,0],
    ["subir-perspectiva","Subir en perspectiva",12,0,0,0],
    ["desde-fondo","Llegar desde el fondo",12,0,0,0],
    ["desde-delante","Llegar desde delante",12,0,0,0],
    ["giro-3d-entrada","Giro 3D completo al entrar",12,0,0,0],
    ["giro-3d-x-entrada","Voltereta 3D al entrar",12,0,0,0],
    ["giro-3d-y","Giro 3D sin parar",12,2,1,0],
    ["giro-3d-x","Voltereta 3D sin parar",12,2,1,0],
    ["giro-3d-diagonal","Giro 3D en diagonal",12,2,1,0],
    ["moneda","Moneda girando",12,2,1,0],
    ["oscilar-3d","Oscilar en 3D",12,2,1,0],
    ["cabecear-3d","Cabecear en 3D",12,2,1,0],
    ["tarjeta-flotante","Tarjeta flotante 3D",12,2,1,0],
    ["respirar-3d","Acercarse y alejarse",12,2,1,0],
    ["volteo-periodico","Voltear de vez en cuando",12,2,1,0],
    ["h-3d-arriba","Inclinar en 3D hacia arriba",12,3,3,0],
    ["h-3d-abajo","Inclinar en 3D hacia abajo",12,3,3,0],
    ["h-3d-izquierda","Inclinar en 3D a la izquierda",12,3,3,0],
    ["h-3d-derecha","Inclinar en 3D a la derecha",12,3,3,0],
    ["h-3d-voltear-x","Voltear en 3D al pasar (horizontal)",12,3,3,0],
    ["h-3d-voltear-y","Voltear en 3D al pasar (vertical)",12,3,3,0],
    ["h-3d-acercar","Acercar en profundidad",12,3,3,0],
    ["scroll-aparecer","Aparecer (fundido) (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-aparecer"],
    ["scroll-aparecer-abajo","Aparecer desde abajo (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-aparecer-abajo"],
    ["scroll-aparecer-arriba","Aparecer desde arriba (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-aparecer-arriba"],
    ["scroll-aparecer-izquierda","Aparecer desde la izquierda (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-aparecer-izquierda"],
    ["scroll-aparecer-derecha","Aparecer desde la derecha (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-aparecer-derecha"],
    ["scroll-aparecer-abajo-lejos","Aparecer desde abajo (lejos) (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-aparecer-abajo-lejos"],
    ["scroll-aparecer-flotando","Aparecer flotando (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-aparecer-flotando"],
    ["scroll-desenfoque","Desenfoque a nítido (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-desenfoque"],
    ["scroll-desenfoque-abajo","Desenfoque a nítido desde abajo (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-desenfoque-abajo"],
    ["scroll-deslizar-izquierda","Deslizar desde la izquierda (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-deslizar-izquierda"],
    ["scroll-deslizar-derecha","Deslizar desde la derecha (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-deslizar-derecha"],
    ["scroll-deslizar-abajo","Deslizar desde abajo (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-deslizar-abajo"],
    ["scroll-ampliar","Ampliar (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-ampliar"],
    ["scroll-ampliar-suave","Ampliar suave (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-ampliar-suave"],
    ["scroll-reducir","Reducir (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-reducir"],
    ["scroll-ampliar-abajo","Ampliar desde abajo (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-ampliar-abajo"],
    ["scroll-girar-leve-abajo","Girar leve desde abajo (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-girar-leve-abajo"],
    ["scroll-estirar-h-izquierda","Estirar desde la izquierda (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-estirar-h-izquierda"],
    ["scroll-revelar-izquierda","Revelar desde la izquierda (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-revelar-izquierda"],
    ["scroll-revelar-subiendo","Revelar subiendo (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-revelar-subiendo"],
    ["scroll-revelar-circulo","Revelar en círculo (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-revelar-circulo"],
    ["scroll-rebotar-abajo","Rebotar desde abajo (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-rebotar-abajo"],
    ["scroll-rebotar-zoom","Rebotar al ampliar (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-rebotar-zoom"],
    ["scroll-elastico-abajo","Elástico desde abajo (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-elastico-abajo"],
    ["scroll-voltear-x","Voltear en 3D desde arriba (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-voltear-x"],
    ["scroll-voltear-y","Voltear en 3D desde la izquierda (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-voltear-y"],
    ["scroll-puerta-izquierda","Abrir como puerta (izquierda) (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-puerta-izquierda"],
    ["scroll-persiana-arriba","Bajar como persiana (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-persiana-arriba"],
    ["scroll-caer-perspectiva","Caer en perspectiva (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-caer-perspectiva"],
    ["scroll-desde-fondo","Llegar desde el fondo (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-desde-fondo"],
    ["scroll-aparecer-gris","Pasar de gris a color (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-aparecer-gris"],
    ["scroll-l-salto","Letras que saltan (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-letras wbfx-l-salto"],
    ["scroll-marcador","Resaltar con marcador (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-marcador-amarillo"],
    ["scroll-contar","Contador de números (al desplazar)",13,1,0,1,"wbfx-scroll wbfx-contar"]
  ];

  var list = DATA.map(function (r) {
    return {
      id: r[0],
      cls: r[6] || 'wbfx-' + r[0],
      name: r[1],
      cat: CATS[r[2]].id,
      kind: KINDS[r[3]],
      anim: ANIMS[r[4]],
      js: !!r[5]
    };
  });
  var variants = VARS.map(function (v) { return { cls: v[0], name: v[1], group: v[2] }; });
  var byId = {};
  list.forEach(function (e) { byId[e.id] = e; });

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function norm(s) {
    s = String(s || '').toLowerCase();
    return s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s;
  }

  function words(s) { return String(s || '').split(/\s+/).filter(Boolean); }

  /** Junta clases sin repetir. */
  function join() {
    var out = [];
    for (var i = 0; i < arguments.length; i++) {
      words(arguments[i]).forEach(function (c) { if (out.indexOf(c) < 0) out.push(c); });
    }
    return out.join(' ');
  }

  /** Quita de una lista de clases todas las wbfx-*. */
  function strip(s) {
    return words(s).filter(function (c) { return c.indexOf('wbfx-') !== 0; }).join(' ');
  }

  /* ----------------------------------------------- hojas de estilo ------ */

  function ensureCss() {
    if (!document.querySelector('link[data-wbfx]')) {
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = WB.efectos.css;
      l.setAttribute('data-wbfx', '1');
      document.head.appendChild(l);
    }
    if (!document.getElementById('wbfxp-style')) {
      var st = document.createElement('style');
      st.id = 'wbfxp-style';
      st.textContent = [
        '.wbfxp-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));height:calc(min(74vh,780px) - 250px);min-height:200px}',
        '.wbfxp-tile{content-visibility:auto;contain-intrinsic-size:auto 124px}',
        '.wbfxp-stage{position:relative;display:grid;place-items:center;height:86px;overflow:hidden;border-radius:4px;contain:paint;',
        'background:radial-gradient(circle at 50% 40%,var(--raise),var(--bg-2));color:var(--txt);perspective:600px}',
        '.wbfxp-tile[data-kind="fondo"] .wbfxp-stage{background:repeating-conic-gradient(var(--bg-2) 0 25%,var(--raise) 0 50%) 0 0/14px 14px}',
        ':where(.wbfxp-demo){display:grid;place-items:center;width:46px;height:46px;border-radius:9px;',
        'background:var(--accent);color:var(--accent-txt,#fff);font:600 12px/1 var(--font,sans-serif)}',
        ':where(.wbfxp-demo.is-text){width:auto;height:auto;border-radius:0;background:none;color:var(--txt);',
        'font:800 26px/1.15 var(--font,sans-serif);padding:2px 4px;white-space:nowrap}',
        ':where(.wbfxp-demo.is-box){width:118px;height:62px;border-radius:8px;background:var(--bg-3,var(--raise));color:var(--txt)}',
        ':where(.wbfxp-demo.is-fondo){width:100%;height:100%;border-radius:0;background:transparent;color:var(--txt);font-size:13px}',
        '.wbfxp-tile[data-anim="siempre"] .wbfxp-demo,.wbfxp-tile[data-anim="siempre"] .wbfxp-demo *{animation-play-state:paused}',
        '.wbfxp-tile[data-anim="siempre"]:hover .wbfxp-demo,.wbfxp-tile[data-anim="siempre"]:hover .wbfxp-demo *,',
        '.wbfxp-tile[data-anim="siempre"].is-on .wbfxp-demo,.wbfxp-tile[data-anim="siempre"].is-on .wbfxp-demo *{animation-play-state:running}',
        '.wbfxp-tag{position:absolute;right:4px;top:4px;z-index:1;font-size:9.5px;line-height:1;padding:2px 5px;border-radius:999px;',
        'background:var(--bg-2);border:1px solid var(--line);color:var(--txt-3);pointer-events:none}',
        '.wbfxp-opts{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding-top:2px}',
        '.wbfxp-opts label{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--txt-2)}',
        '.wbfxp-opts select{font-size:12px;padding:3px 6px}',
        '.wbfxp-pick{font-size:12px;color:var(--txt-2);min-height:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
        '.wbfxp-pick code{font-family:var(--mono,monospace);color:var(--txt-3);margin-left:6px}'
      ].join('');
      document.head.appendChild(st);
    }
  }

  /* ----------------------------------------------- miniaturas ----------- */

  var KIND_TAG = { entrada: 'al cargar', scroll: 'al desplazar', bucle: 'sin parar', hover: 'ratón', texto: 'texto', fondo: 'fondo' };

  /** Muestra de prueba segun el tipo de efecto. */
  function demoFor(e, sample) {
    var d = el('span', 'wbfxp-demo');
    if (e.kind === 'texto' || /^l-|^scroll-l-/.test(e.id) || /marcador|contar/.test(e.id)) {
      d.classList.add('is-text');
      d.textContent = /contar/.test(e.id) ? '1.250' : (sample || 'Texto');
    } else if (e.kind === 'fondo' && e.cat === 'fondos') {
      d.classList.add('is-fondo');
      d.textContent = 'Fondo';
    } else if (e.cat === 'bordes' || /subrayar|rellenar|espaciar|sombra-dura/.test(e.id)) {
      d.classList.add('is-box');
      d.textContent = /subrayar|espaciar/.test(e.id) ? 'Enlace' : 'Caja';
    } else {
      d.textContent = 'Aa';
    }
    d._base = d.className;
    d._text = d.textContent;
    return d;
  }

  // simulacion de los efectos que en la web hace wb-efectos.js
  function letras(d) {
    var txt = d._text, n = 0;
    d.textContent = '';
    txt.split('').forEach(function (ch) {
      var l = el('span', 'wbfx-l', ch);
      l.style.setProperty('--wbfx-li', n++);
      d.appendChild(l);
    });
  }
  function simular(d, e) {
    clearTimeout(d._tm);
    if (e.cls.indexOf('wbfx-escribir') > -1) {
      var i = 0;
      d.textContent = '';
      var t = document.createTextNode(''), c = el('span', 'wbfx-caret');
      d.appendChild(t); d.appendChild(c);
      (function paso() {
        t.nodeValue = d._text.slice(0, ++i);
        if (i < d._text.length) d._tm = setTimeout(paso, 90);
      })();
    } else if (e.cls.indexOf('wbfx-contar') > -1) {
      var t0 = Date.now();
      (function f() {
        var p = Math.min(1, (Date.now() - t0) / 1400);
        d.textContent = String(Math.round(1250 * (1 - Math.pow(1 - p, 3)))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        if (p < 1) d._tm = setTimeout(f, 30);
      })();
    }
  }

  /** Pone el efecto en la muestra; replay vuelve a empezar. */
  function play(d, e, extra) {
    var cls = join(e.cls, extra).replace(/\bwbfx-(scroll|repetir|hover)\b/g, '');
    if (cls.indexOf('wbfx-letras') > -1 && !d.querySelector('.wbfx-l')) letras(d);
    d.className = d._base;
    void d.offsetWidth;
    d.className = join(d._base, cls);
    if (e.js) simular(d, e);
  }

  /* ----------------------------------------------- selector ------------- */

  /**
   * Abre el selector de efectos.
   * @param {object} opts  title, kind (texto o lista), cat, current (clases actuales),
   *                       sample (texto de muestra), allowNone, variants (false = sin opciones)
   * @returns {Promise<{cls:string, effect:object, variants:string[]}|null>}
   */
  function picker(opts) {
    opts = opts || {};
    ensureCss();
    var kinds = opts.kind ? [].concat(opts.kind) : null;
    var pool = list.filter(function (e) { return !kinds || kinds.indexOf(e.kind) > -1; });
    var cats = [{ id: '', name: 'Todos' }].concat(CATS.filter(function (c) {
      return pool.some(function (e) { return e.cat === c.id; });
    }));
    var cat = opts.cat && cats.some(function (c) { return c.id === opts.cat; }) ? opts.cat : '';
    var chosen = null, chosenTile = null;

    // efecto y variantes de partida
    var cur = words(opts.current);
    var curVars = cur.filter(function (c) { return variants.some(function (v) { return v.cls === c; }); });
    pool.slice().sort(function (a, b) { return b.cls.length - a.cls.length; }).some(function (e) {
      var ok = words(e.cls).every(function (c) { return cur.indexOf(c) > -1; });
      if (ok) chosen = e;
      return ok;
    });

    var input = el('input', 'input art-search');
    input.type = 'search';
    input.placeholder = 'Buscar: aparecer, rebote, flotar, neón, fondo, 3D…';
    input.spellcheck = false;
    input.autocomplete = 'off';
    var info = el('span', 'art-count');
    var chips = el('div', 'art-cats');
    cats.forEach(function (c) {
      var b = el('button', 'art-cat' + (c.id === cat ? ' is-on' : ''), c.name);
      b.type = 'button';
      b.setAttribute('data-cat', c.id);
      b.addEventListener('click', function () {
        cat = c.id;
        [].forEach.call(chips.children, function (x) { x.classList.toggle('is-on', x.getAttribute('data-cat') === cat); });
        filter();
        grid.scrollTop = 0;
      });
      chips.appendChild(b);
    });
    var grid = el('div', 'art-grid wbfxp-grid');
    var empty = el('p', 'art-empty', 'Ningún efecto coincide con la búsqueda.');
    empty.hidden = true;

    // opciones (variantes) agrupadas en desplegables
    var selects = [];
    var opt = el('div', 'wbfxp-opts');
    var GROUPS = [['Cuándo', 'Cuándo'], ['Velocidad', 'Velocidad'], ['Retraso', 'Retraso'], ['Repetición', 'Repetir'], ['Intensidad', 'Intensidad'], ['Curva', 'Curva']];
    if (opts.variants !== false) {
      GROUPS.forEach(function (g) {
        var lab = el('label', null, g[1]);
        var s = el('select', 'input');
        var o0 = el('option', null, 'Normal');
        o0.value = '';
        s.appendChild(o0);
        variants.forEach(function (v) {
          if (v.group !== g[0]) return;
          var o = el('option', null, v.name);
          o.value = v.cls;
          if (curVars.indexOf(v.cls) > -1) o.selected = true;
          s.appendChild(o);
        });
        s.addEventListener('change', function () { if (chosenTile) replay(chosenTile); showPick(); });
        lab.appendChild(s);
        opt.appendChild(lab);
        selects.push(s);
      });
    }
    function varCls() { return selects.map(function (s) { return s.value; }).filter(Boolean); }

    var pick = el('div', 'wbfxp-pick');
    function showPick() {
      pick.textContent = '';
      if (!chosen) { pick.textContent = 'Elige un efecto: un clic lo prueba, doble clic lo aplica.'; return; }
      pick.appendChild(document.createTextNode('Elegido: ' + chosen.name));
      pick.appendChild(el('code', null, join(chosen.cls, varCls().join(' '))));
    }

    function replay(t) {
      var e = t._e;
      if (t._demo) play(t._demo, e, t === chosenTile ? varCls().join(' ') : '');
    }

    // las muestras se preparan al verse; las que se mueven siempre, quietas hasta pasar el raton
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (!en.isIntersecting) return;
        var t = en.target;
        io.unobserve(t);
        var d = demoFor(t._e, opts.sample);
        t._demo = d;
        t.querySelector('.wbfxp-stage').appendChild(d);
        if (t._e.anim !== 'una') play(d, t._e, '');
      });
    }, { root: grid, rootMargin: '150px' });

    var tiles = pool.map(function (e) {
      var t = el('button', 'art-card wbfxp-tile');
      t.type = 'button';
      t.title = e.name + '\n' + e.cls;
      t.setAttribute('data-kind', e.kind);
      t.setAttribute('data-anim', e.anim);
      t._e = e;
      t._key = norm(e.name + ' ' + e.id + ' ' + KIND_TAG[e.kind] + ' ' + CATS.filter(function (c) { return c.id === e.cat; })[0].name);
      var stage = el('span', 'wbfxp-stage');
      stage.appendChild(el('span', 'wbfxp-tag', KIND_TAG[e.kind]));
      t.appendChild(stage);
      t.appendChild(el('span', 'art-name', e.name));
      t.addEventListener('mouseenter', function () {
        if (!t._demo) return;
        if (e.kind === 'hover') t._demo.classList.add('wbfx-hov');
        else if (e.anim === 'una') replay(t);
      });
      t.addEventListener('mouseleave', function () {
        if (t._demo && e.kind === 'hover' && t !== chosenTile) t._demo.classList.remove('wbfx-hov');
      });
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('dblclick', function () { select(t); closeWith('ok'); });
      grid.appendChild(t);
      io.observe(t);
      if (chosen === e) chosenTile = t;
      return t;
    });

    function select(t) {
      if (chosenTile && chosenTile !== t) {
        chosenTile.classList.remove('is-on');
        if (chosenTile._demo && chosenTile._e.kind === 'hover') chosenTile._demo.classList.remove('wbfx-hov');
      }
      chosenTile = t;
      chosen = t._e;
      t.classList.add('is-on');
      replay(t);
      if (t._demo && chosen.kind === 'hover') t._demo.classList.add('wbfx-hov');
      showPick();
    }

    function filter() {
      var ws = words(norm(input.value)), shown = 0;
      tiles.forEach(function (t) {
        var ok = (!cat || t._e.cat === cat) && ws.every(function (w) { return t._key.indexOf(w) > -1; });
        t.hidden = !ok;
        if (ok) shown++;
      });
      info.textContent = shown + (shown === 1 ? ' efecto' : ' efectos') + (shown !== tiles.length ? ' de ' + tiles.length : '');
      empty.hidden = shown > 0;
    }
    input.addEventListener('input', filter);
    filter();
    if (chosenTile) chosenTile.classList.add('is-on');
    showPick();

    var top = el('div', 'art-top');
    top.appendChild(input);
    top.appendChild(info);
    var body = el('div', 'art-gal');
    [top, chips, grid, empty, opt, pick].forEach(function (n) { if (n !== opt || selects.length) body.appendChild(n); });

    var buttons = [];
    if (opts.allowNone) buttons.push({ id: 'none', label: 'Quitar efecto' });
    buttons.push({ id: 'cancel', label: 'Cancelar', isCancel: true });
    buttons.push({ id: 'ok', label: 'Aplicar', variant: 'primary', isDefault: true });

    var dlg = WB.dlg.show({
      kind: 'info', title: opts.title || 'Efectos animados (' + pool.length + ')', wide: 1040, body: body, buttons: buttons
    });

    // el cuerpo del dialogo es mas alto de lo normal para que quepa la rejilla
    if (body.parentNode && body.parentNode.style) body.parentNode.style.maxHeight = 'min(74vh, 780px)';

    // cierra pulsando el boton del pie (Aplicar es el ultimo)
    function closeWith(id) {
      var box = body.closest('.dialog');
      var bs = box ? box.querySelectorAll('.dialog-foot .btn') : [];
      var i = id === 'ok' ? bs.length - 1 : -1;
      if (i > -1 && bs[i]) bs[i].click();
    }

    setTimeout(function () {
      input.focus();
      // solo se desplaza la rejilla, no el dialogo
      if (chosenTile) grid.scrollTop += chosenTile.getBoundingClientRect().top - grid.getBoundingClientRect().top - grid.clientHeight / 2 + 60;
    }, 60);

    return dlg.then(function (id) {
      io.disconnect();
      tiles.forEach(function (t) { if (t._demo) clearTimeout(t._demo._tm); });
      if (id === 'none') return { cls: '', effect: null, variants: [] };
      if (id !== 'ok' || !chosen) return null;
      var vs = varCls();
      return { cls: join(chosen.cls, vs.join(' ')), effect: chosen, variants: vs };
    });
  }

  WB.efectos = {
    cats: CATS,
    list: list,
    variants: variants,
    css: 'web/wb-efectos.css',
    js: 'web/wb-efectos.js',
    picker: picker,
    find: function (id) { return byId[id] || null; },
    strip: strip,
    join: join,
    ensureCss: ensureCss
  };
})();
