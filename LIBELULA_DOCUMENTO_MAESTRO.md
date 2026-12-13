LIBÉLULA

Documento maestro de contexto, especificaciones y continuidad del proyecto

Versión: 1.0 Fecha: 4 de diciembre de 2026 Estado: En desarrollo — etapa de definición, auditoría y planificación Propietario del proyecto: Usuario Repositorio: https://github.com/diegoFernandezB/libelula

1. INSTRUCCIONES PARA LA IA QUE TRABAJE EN ESTE PROYECTO

Este documento contiene el contexto funcional y técnico de Libélula. Debes leerlo antes de proponer cambios, escribir código o tomar decisiones de arquitectura.

Reglas obligatorias

No escribas, modifiques, elimines ni ejecutes cambios sobre el código sin autorización expresa del usuario.

El trabajo debe realizarse por fases y respetar el roadmap acordado.

Antes de implementar una funcionalidad, explica qué se propone hacer y por qué.

Si existe una duda que pueda cambiar el diseño, pregunta antes de asumir.

No inventes datos médicos, dosis, parámetros ni indicaciones clínicas.

Diferencia claramente entre:

Decisiones confirmadas por el usuario.

Propuestas pendientes de aprobación.

Información técnica comprobada.

Información médica orientativa.

Aspectos pendientes de validación clínica.

No presentes una regla matemática como clínicamente validada solo porque sus pruebas de programación sean satisfactorias.

Mantén la documentación actualizada cuando el usuario apruebe nuevas decisiones.

No dupliques reglas de cálculo entre la aplicación y la API.

Prioriza la seguridad, la trazabilidad, la transparencia y la posibilidad de auditar los resultados.

Regla principal: primero analizar, después proponer, luego acordar y finalmente implementar cuando el usuario lo autorice.

2. DESCRIPCIÓN GENERAL

Libélula es un proyecto personal para desarrollar un sistema de registro, seguimiento y análisis de glucosa, con herramientas de cálculo relacionadas con la insulina y los carbohidratos.

El objetivo es disponer de una aplicación que permita:

Registrar glucemias.

Registrar insulina basal y rápida.

Registrar comidas y carbohidratos.

Calcular componentes de un bolo de manera diferenciada.

Estimar insulina activa (IOB).

Importar registros de mySugr.

Analizar tendencias y patrones.

Generar informes para compartir con el equipo médico.

Incorporar fotografías de alimentos y recetas.

Evaluar una futura integración con Apple Salud.

Alcance inicial

El proyecto será inicialmente de uso exclusivamente personal.

No se está diseñando por ahora como una aplicación comercial ni como una plataforma multiusuario.

La arquitectura debe evitar complejidad innecesaria, pero permitir futuras ampliaciones.

Naturaleza del proyecto

Libélula es una herramienta de registro, organización, análisis y apoyo informativo.

No debe presentarse como sustituto del equipo médico, ni como un sistema de prescripción o tratamiento autónomo.

Los cálculos relacionados con insulina deben considerarse no aptos para decisiones terapéuticas reales hasta que sus reglas y comportamiento hayan sido revisados y validados clínicamente.

3. DECISIONES FUNCIONALES CONFIRMADAS

3.1. Cálculo del bolo en tres componentes

El usuario decidió que el cálculo debe mostrar tres componentes independientes:

Bolo correspondiente a los carbohidratos.

Corrección correspondiente a la glucemia.

Insulina activa (IOB).

Estos componentes deben mostrarse separadamente y con sus respectivos valores.

No se debe asumir que todos los componentes tienen que sumarse o restarse automáticamente para obtener una dosis final.

La regla exacta de combinación deberá documentarse y validarse antes de implementarla como recomendación de dosis.

3.2. Insulina basal y rápida

La gestión debe mantener dos registros independientes.

Insulina basal:

Registro de fecha y hora.

Registro de unidades.

Historial de aplicaciones.

Posibilidad de identificar registros modificados o anulados.

Alertas sobre registros incompletos o situaciones que requieran revisión.

Insulina rápida:

Registro de fecha y hora.

Registro de unidades.

Historial de bolos.

Cálculo de insulina activa (IOB).

Posibilidad de identificar registros modificados o anulados.

No confundir el registro de insulina basal con el cálculo de IOB de insulina rápida.

3.3. Datos desconocidos

Cuando falte información necesaria:

La aplicación debe preguntar al usuario.

Debe permitir dejar el campo en blanco.

No debe inventar un valor.

No debe reemplazar un dato desconocido por cero.

Debe identificar claramente los datos ausentes.

Si un dato es imprescindible para una operación segura, debe impedir esa operación hasta disponer de la información necesaria.

3.4. Origen de los parámetros

Las reglas y parámetros personales deben basarse exclusivamente en las indicaciones del equipo médico del usuario.

Cada parámetro debe tener trazabilidad documental.

3.5. Referencias médicas orientativas

El usuario eligió la opción A:

Libélula podrá mostrar referencias habituales encontradas en fuentes médicas fiables, pero exclusivamente como información orientativa.

Condiciones:

No activar automáticamente esos valores.

No utilizarlos para configurar el perfil personal.

No confundirlos con indicaciones médicas individuales.

Mostrar su procedencia.

Registrar la fecha de consulta.

Mantenerlos separados de los parámetros personales.

4. DEFINICIÓN DEL MODELO IOB

4.1. Modelo matemático acordado inicialmente

Se utilizará como modelo inicial de cálculo una aproximación lineal de insulina activa durante cuatro horas.

La referencia acordada es:

Tiempo transcurrido

Porcentaje activo aproximado

Aplicación del bolo

100 %

1 hora

75 %

2 horas

50 %

3 horas

25 %

4 horas

0 %

La fórmula matemática es:

IOB = U × max(0, 1 - t / 4)

Donde:

U: unidades del bolo original.

t: horas transcurridas desde la aplicación.

4: duración del modelo expresada en horas.

Ejemplo puramente matemático: un bolo de 4 unidades tendría una estimación de 3 unidades restantes después de una hora, 2 después de dos horas y 1 después de tres horas.

4.2. Consideraciones importantes

Este modelo es una simplificación matemática.

No representa necesariamente la curva farmacológica real de la insulina utilizada por el usuario.

La duración de cuatro horas es una decisión del modelo inicial, no una afirmación de que toda insulina rápida tenga exactamente esa duración de acción.

La implementación futura deberá considerar:

Fecha y hora de cada bolo.

Cantidad de unidades.

Estado del registro: activo, modificado o anulado.

Eventos futuros.

Eventos fuera de la ventana de duración.

Duplicados.

Diferencias de zonas horarias.

Precisión de los cálculos.

4.3. Comportamiento esperado

Un bolo recién registrado representa el 100 % de sus unidades originales.

La estimación disminuye linealmente con el tiempo.

No puede resultar una IOB negativa.

Un bolo anulado no debe contribuir a la IOB.

Un evento futuro no debe generar insulina activa negativa.

Debe poder consultarse qué registros contribuyen al resultado.

Pendiente de validación: definir clínicamente el uso de IOB en el cálculo final y cómo debe mostrarse para evitar interpretaciones incorrectas.

5. SEGURIDAD Y VALIDACIÓN CLÍNICA

La seguridad es uno de los pilares del proyecto.

El sistema debe diferenciar entre:

Bloqueo de una operación.

Advertencia informativa.

Solicitud de confirmación.

Dato pendiente.

Dato inválido.

Resultado disponible, pero con limitaciones.

No todas las advertencias deben convertirse automáticamente en bloqueos, ni todos los valores límite deben permitir continuar.

Estas reglas deberán definirse expresamente.

5.1. Parámetros de seguridad

Se deben documentar, entre otros:

Glucemia objetivo.

Umbral de glucemia baja.

Rango de glucemias plausibles.

Factor de sensibilidad.

Relación insulina/carbohidratos.

Incremento mínimo de dosis.

Límite de bolo.

Límite de basal.

Duración de IOB.

Umbral de alerta de cetonas.

Intervalo de referencia entre aplicaciones de basal.

Cada parámetro debe incluir:

Campo

Descripción

Nombre

Identificación del parámetro

Valor

Valor configurado

Unidad

Unidad correspondiente

Procedencia

Indicación médica o fuente

Fecha de registro

Cuándo se incorporó

Fecha de revisión

Cuándo se revisó

Estado

Confirmado o pendiente

Observaciones

Aclaraciones relevantes

Los parámetros desconocidos deben quedar en blanco y pendientes de confirmación.

5.2. Límites habituales

Se podrán investigar referencias médicas habituales para mostrar información orientativa.

No se deben adoptar automáticamente como reglas personales.

La IA debe distinguir entre referencias generales y las indicaciones médicas concretas del usuario.

5.3. Bloqueos y límites

Los límites máximos y mínimos deberán tener un comportamiento claramente definido.

No se debe confundir solicitar una confirmación con bloquear una operación.

Una confirmación adicional no debe utilizarse para permitir de manera automática una operación que debería estar bloqueada.

La definición definitiva de estos comportamientos queda pendiente de revisión y aprobación.

6. TRAZABILIDAD

La trazabilidad es un requisito confirmado.

Libélula debe permitir reconstruir cómo se obtuvo cada resultado.

6.1. Trazabilidad de parámetros

Guardar:

Valor.

Unidad.

Fuente.

Fecha de incorporación.

Fecha de modificación.

Estado de validación.

Observaciones.

6.2. Trazabilidad de cálculos

Cada resultado debería poder identificar:

Datos de entrada utilizados.

Parámetros aplicados.

Historial relevante.

Versión del motor de cálculo.

Fecha y hora.

Componentes calculados.

Alertas generadas.

Motivos de bloqueo, si corresponde.

6.3. Trazabilidad de registros

Los registros deben permitir distinguir:

Registro original.

Registro corregido.

Registro anulado.

Registro importado.

Registro manual.

Registro estimado.

Registro procedente de fotografía.

No sobrescribir silenciosamente información histórica importante.

7. ALIMENTOS Y CARBOHIDRATOS

El sistema debe permitir registrar alimentos y comidas.

El modelo actual contempla:

Nombre del alimento.

Carbohidratos mínimos.

Carbohidratos máximos opcionales.

Estado de verificación.

El comportamiento actual del núcleo utiliza el valor bajo para calcular el total de carbohidratos y permite identificar alimentos no verificados.

Esto requiere una revisión funcional posterior.

Se debe estudiar cómo diferenciar:

Valor confirmado.

Valor estimado.

Valor leído de una etiqueta.

Valor estimado desde una fotografía.

Valor pendiente de confirmar.

No presentar una estimación obtenida por fotografía como un dato nutricional confirmado.

8. ESTADO TÉCNICO ACTUAL

8.1. Repositorio

Repositorio GitHub:

https://github.com/diegoFernandezB/libelula

Estructura comprobada:

libelula/
├── .gitignore
├── README.md
├── api/
│   └── .gitkeep
├── app/
│   └── .gitkeep
└── scripts/
    ├── .gitkeep
    ├── calc_core.py
    └── tests/
        └── test_calc_core.py

La fase de preparación del entorno está completada según las comprobaciones realizadas por el usuario.

Se confirmó disponibilidad de:

Git.

GitHub CLI autenticado.

Node y npm.

Python.

Remoto de GitHub configurado.

8.2. Estado de la estructura

app/: estructura creada, todavía sin aplicación React implementada.

api/: estructura creada, todavía sin API FastAPI implementada.

scripts/: contiene el núcleo Python y sus pruebas.

La estructura inicial del repositorio está creada, pero no debe considerarse terminada toda la fase 1 funcional.

8.3. Pruebas automatizadas

El usuario ejecutó:

python3 -m pytest scripts/tests/test_calc_core.py -v

Resultado comunicado:

17 passed in 0.11s

Esto confirma que los 17 casos ejecutados pasaron en ese momento.

No implica validación clínica ni cobertura exhaustiva de todos los escenarios.

9. AUDITORÍA DEL NÚCLEO DE CÁLCULO ACTUAL

El usuario compartió el contenido de:

scripts/calc_core.py

scripts/tests/test_calc_core.py

La auditoría técnica identificó los siguientes aspectos.

9.1. Funcionalidades existentes

El núcleo contempla:

Redondeo hacia abajo según el incremento configurado.

Cálculo de IOB lineal.

Evaluación de registros de basal.

Evaluación de carbohidratos por comida.

Cálculo de componentes de bolo.

Validaciones básicas de glucemia, carbohidratos e IOB.

Alertas de glucemia baja.

Alertas de cetonas.

Alertas por insulina activa.

Alertas por dosis superiores a determinados límites.

9.2. Hallazgos críticos

IOB no descontada del resultado final.

El código calcula la IOB y genera una alerta, pero no la descuenta del resultado.

Esto debe mantenerse como un punto explícito de diseño pendiente. No se debe corregir suponiendo que descontar toda la IOB es automáticamente correcto.

Límites máximos.

Los límites máximos de bolo y basal generan solicitudes de confirmación adicional, pero no bloquean la operación.

Debe acordarse el comportamiento definitivo.

Glucemia baja.

El código actual bloquea cuando la glucemia es estrictamente inferior a 70 mg/dL. Exactamente 70 mg/dL permite continuar.

Debe revisarse y documentarse el comportamiento esperado.

9.3. Hallazgos de validación

Se detectaron validaciones incompletas:

Algunos parámetros no comprueban valores finitos.

Faltan comprobaciones de coherencia entre parámetros.

carbs_high_g no tiene una validación completa de finitud.

No están cubiertos todos los casos de datos ausentes o inválidos.

No se han definido todos los comportamientos ante historiales incompletos.

9.4. Modelo farmacológico

La IOB implementada utiliza una reducción lineal.

Es una simplificación matemática y no distingue diferentes perfiles farmacológicos.

No contempla actualmente un modelo de IOB de insulina basal.

9.5. Pruebas pendientes de ampliar

Entre los escenarios que conviene incorporar:

IOB inválida o no finita.

Parámetros inválidos.

Fechas y zonas horarias incompatibles.

Eventos duplicados.

Eventos editados y anulados.

Carbohidratos extremos.

Glucemias fuera del rango plausible.

Dosis superiores a límites.

Incrementos de dosis diferentes.

Historial ausente.

Situaciones donde no debería calcularse por falta de datos.

No implementar estos cambios hasta que se acuerde el comportamiento esperado.

10. ARQUITECTURA PREVISTA

La ruta tecnológica inicial contempla:

Aplicación web

React.

Funciones previstas:

Interfaz de usuario.

Chat local.

Registro de datos.

Cálculos.

Visualización de historial.

Almacenamiento local.

Posibilidad de instalarse en iPhone.

Cola de sincronización.

API

FastAPI con Pydantic y OpenAPI.

Funciones previstas:

Recepción de registros.

Entrega de registros.

Autenticación mediante token.

Sincronización.

Respaldo.

Base de datos

Neon Postgres.

Uso previsto como copia de respaldo y almacenamiento sincronizado.

Otros servicios

Gemini: procesamiento de fotografías, si se aprueba su integración.

Recordatorios de iOS: posible gestión de recordatorios de insulina basal.

GitHub Pages: posible alojamiento gratuito de la aplicación.

Render: posible alojamiento de la API.

Decisión arquitectónica pendiente

Debe definirse cómo compartir el núcleo de reglas entre React y FastAPI.

React en el navegador no ejecuta Python directamente.

No se debe duplicar la lógica de cálculo en dos implementaciones independientes sin un mecanismo que garantice su equivalencia.

Antes de elegir tecnología, estudiar alternativas que permitan una única fuente de verdad para las reglas de cálculo.

11. ROADMAP DEL PROYECTO

El usuario estableció este plan maestro:

Fase

Resultado esperado

Estado

0. Preparar Mac

Herramientas y GitHub

Completada

1. Repositorio

Estructura inicial del proyecto

Creada, parcialmente pendiente

2. Núcleo de cálculo

Fórmulas, reglas de seguridad y pruebas

En auditoría

3. Aplicación web

React, chat local, datos en teléfono

Pendiente

4. Importador mySugr

Importación de Excel

Pendiente

5. Despliegue gratuito

App en GitHub Pages

Pendiente

6. API y respaldo

FastAPI, Neon, cifrado y sincronización

Pendiente

7. Análisis e informes

Patrones, AGP e informes PDF

Pendiente

8. Fotos, recetas y Apple Salud

Integraciones adicionales

Pendiente

Principio de desarrollo

No avanzar automáticamente a la siguiente fase por haber terminado una tarea técnica.

Cada fase debe tener criterios de aceptación claros.

12. PENDIENTES DE DEFINICIÓN

La IA que continúe el proyecto debe ayudar a resolver, mediante preguntas y propuestas, los siguientes temas:

Comportamiento definitivo de los tres componentes del bolo.

Presentación y uso de la IOB.

Reglas de bloqueo y advertencias.

Límites de seguridad personales.

Manejo de datos ausentes.

Validación de los parámetros.

Registro de cambios y auditoría.

Arquitectura del núcleo compartido.

Estrategia de almacenamiento local y sincronización.

Protección de datos personales y copias de seguridad.

Importación y conciliación de registros de mySugr.

Criterios de aceptación de la fase 2.

No completar estos puntos mediante suposiciones.

13. CÓMO DEBE TRABAJAR LA IA CON EL USUARIO

El usuario prefiere un desarrollo ordenado y progresivo.

La forma de trabajo debe ser:

Revisar el estado real del proyecto.

Identificar lo que está terminado y lo que falta.

Explicar los problemas en lenguaje comprensible.

Proponer una solución.

Hacer preguntas cuando exista una decisión pendiente.

Esperar aprobación.

Implementar solo con autorización expresa.

Ejecutar pruebas cuando se autorice la implementación.

Documentar el resultado.

Actualizar este documento maestro.

No saturar al usuario con formularios extensos. Hacer preguntas concretas, preferiblemente de una en una.

Evitar repetir preguntas que ya fueron contestadas.

No afirmar que se ha revisado un archivo o repositorio si no se ha accedido realmente a su contenido.

No afirmar que las pruebas pasaron si no se ejecutaron o si el usuario no ha proporcionado su resultado.

14. PRÓXIMA TAREA RECOMENDADA

El siguiente trabajo recomendado es preparar una especificación funcional detallada de la fase 2: núcleo de cálculo.

Debe incluir:

Entradas y salidas de cada componente.

Reglas de cálculo.

Comportamiento de la IOB.

Datos obligatorios y opcionales.

Bloqueos y advertencias.

Validaciones.

Casos de prueba.

Trazabilidad.

Criterios de aceptación.

Esta especificación debe ser revisada y aprobada por el usuario antes de modificar calc_core.py o sus pruebas.

15. INSTRUCCIÓN FINAL PARA CUALQUIER IA

Estás colaborando en el proyecto Libélula.

Tu objetivo no es simplemente escribir código: es ayudar a construir un sistema coherente, seguro, verificable y documentado.

Debes respetar las decisiones confirmadas, identificar claramente los aspectos pendientes y evitar inventar información.

El usuario es quien toma las decisiones finales.

No programes, no modifiques archivos y no realices cambios en el repositorio hasta recibir autorización expresa del usuario.

Comienza cada nueva etapa explicando brevemente el estado conocido y cuál es el siguiente paso lógico.

16. NUEVAS DECISIONES FUNCIONALES — 4 DE DICIEMBRE DE 2026

Esta sección incorpora las decisiones acordadas posteriormente a la versión 1.0 del documento maestro.

16.1. Componentes del cálculo del bolo

Se confirma que el cálculo tendrá tres componentes independientes:

Insulina correspondiente a los carbohidratos.

Insulina correspondiente a la corrección de glucemia.

Insulina activa (IOB).

La IOB es exclusivamente información adicional.

Reglas confirmadas:

La IOB nunca se descuenta de la dosis calculada.

La IOB nunca se suma a los componentes del bolo.

La corrección nunca se resta del componente de carbohidratos.

El resultado del bolo se obtiene sumando exclusivamente los componentes de carbohidratos y corrección.

La IOB se presenta separadamente, antes o después del resultado según el diseño visual, pero sin intervenir en su cálculo.

Fórmula:

Bolo = Componente de carbohidratos + Componente de corrección.

16.2. Correcciones negativas

Cuando el cálculo matemático de la corrección produzca un resultado negativo:

El componente de corrección se limitará a 0.

Nunca se mostrarán unidades negativas.

No se restará ningún valor del componente de carbohidratos.

Las situaciones de glucemia baja tendrán sus propias reglas de seguridad.

Un resultado de corrección igual a cero no debe confundirse con una corrección desconocida o no calculada.

16.3. Presentación de valores y redondeo

Se acuerda:

Mostrar un decimal en la interfaz principal.

Permitir consultar dos decimales en el detalle de IOB.

Mantener precisión interna suficiente para evitar errores acumulativos.

No utilizar los valores redondeados visualmente como entradas para cálculos posteriores.

La presentación debe ser clara y permitir consultar el detalle cuando sea necesario.

16.4. Presentación visual de IOB

La IOB tendrá una representación cromática progresiva:

Verde: poca o ninguna insulina activa.

Amarillo: nivel intermedio.

Naranja: nivel elevado.

Rojo: mayor cantidad de insulina activa.

La transición será progresiva, no una clasificación clínica.

La escala se diseñará como recurso visual orientativo. Su correspondencia matemática y su rango de representación deberán documentarse.

El color no sustituye al valor numérico ni constituye una indicación terapéutica.

La IOB nunca podrá mostrarse como un valor negativo. Si el cálculo resulta inferior a cero, se mostrará cero.

16.5. Datos ausentes y valores nulos

Se confirma que un dato desconocido no debe convertirse automáticamente en cero.

Cuando falte un dato necesario, Libélula deberá permitir distinguir:

Valor conocido.

Valor igual a cero.

Valor desconocido.

Valor que el usuario decide no ingresar.

Cuando corresponda, se preguntará si el usuario desea dejar el campo nulo o registrar explícitamente un cero.

El valor nulo y el cero deben conservar significados diferentes en la base de datos y en los cálculos.

El usuario podrá decidir no introducir la glucemia en una ocasión determinada y continuar con el cálculo del componente de carbohidratos.

16.6. Resultado final completo o parcial

Se acuerda que Libélula podrá mostrar un resultado de bolo aunque no estén disponibles todos los componentes.

Ejemplo:

Carbohidratos: 2,0 U.

Corrección: no ingresada.

Resultado parcial: 2,0 U.

IOB: información independiente.

El resultado deberá identificarse expresamente como parcial.

Si ambos componentes están calculados, el resultado se identificará como completo.

Si un componente está pendiente, no se inventará un valor ni se interpretará automáticamente como cero.

Los estados de cada componente serán independientes:

Calculado.

Pendiente de información.

Bloqueado.

Un componente bloqueado por una regla de seguridad no podrá eludirse mediante la presentación de un resultado parcial.

16.7. Reconocimiento de alimentos mediante fotografías y nombres

Se confirma el interés en incorporar dos formas de identificación de comidas:

A. Mediante fotografía

El usuario podrá fotografiar una comida para que un sistema de inteligencia artificial identifique los alimentos y estime sus cantidades y carbohidratos.

B. Mediante descripción textual

El usuario podrá escribir el nombre de un plato o comida para obtener una estimación de su composición nutricional.

En ambos casos, el resultado deberá incluir:

Identificación de alimentos o ingredientes.

Cantidades o porciones estimadas.

Carbohidratos estimados.

Valor mínimo y máximo cuando exista incertidumbre.

Valor central estimado.

Procedencia de la información.

Método de identificación.

Nivel de confianza, cuando esté disponible.

Estado de verificación.

Se adopta la presentación mediante intervalos como opción preferida.

Ejemplo ilustrativo:

Carbohidratos mínimos: 38 g.

Valor central estimado: 43 g.

Carbohidratos máximos: 48 g.

Las estimaciones obtenidas mediante fotografías o descripciones no deben presentarse como datos nutricionales confirmados.

El usuario deberá poder revisar y corregir las cantidades y los carbohidratos antes de utilizar los datos en el cálculo.

La integración con Gemini prevista en la arquitectura podrá evaluarse para implementar esta funcionalidad.

16.8. Integración con el motor de cálculo

Las nuevas funcionalidades de reconocimiento de alimentos deberán integrarse con el núcleo existente.

No se deberá duplicar la lógica matemática del cálculo de carbohidratos o del bolo.

Los datos estimados por inteligencia artificial deberán mantener su procedencia y estado de verificación.

La aplicación deberá distinguir entre una estimación nutricional y un dato confirmado por el usuario.

16.9. Criterios de trabajo y continuidad

Se confirma que el desarrollo debe aprovechar el código existente.

Archivos actuales:

scripts/calc_core.py

scripts/tests/test_calc_core.py

La existencia de 17 pruebas satisfactorias constituye un antecedente técnico, pero no implica que el motor esté terminado ni validado clínicamente.

Antes de modificar el código se deberá:

Revisar la versión actual de los archivos.

Auditar las funciones existentes.

Identificar qué reglas ya están implementadas.

Comparar su comportamiento con esta especificación.

Identificar las diferencias.

Proponer los cambios necesarios.

Definir y ampliar los casos de prueba.

Obtener autorización expresa antes de implementar.

No se debe reemplazar código existente sin justificar previamente la necesidad.

17. ESTADO DE LAS NUEVAS DECISIONES

Funcionalidad

Estado

IOB independiente del bolo

Confirmado

Suma exclusiva de carbohidratos y corrección

Confirmado

Corrección negativa limitada a cero

Confirmado

IOB negativa limitada a cero

Confirmado

Presentación principal con un decimal

Confirmado

Detalle de IOB con dos decimales

Confirmado

Escala progresiva de colores

Confirmado

Datos nulos diferenciados de cero

Confirmado

Resultados parciales

Confirmado

Estados independientes por componente

Confirmado

Reconocimiento de alimentos por fotografía

Confirmado como funcionalidad prevista

Identificación de platos por nombre

Confirmado como funcionalidad prevista

Presentación de intervalos de carbohidratos

Confirmado

Revisión y corrección de estimaciones

Requisito funcional

Biblioteca personal de recetas y alimentos

Pendiente de definición

Implementación y validación del motor

Pendiente

Nota: Las decisiones funcionales anteriores no equivalen a validación clínica de los cálculos de insulina. El motor seguirá considerándose no apto para decisiones terapéuticas reales hasta completar las revisiones correspondientes.


Documento de contexto, especificaciones y continuidad del proyectoLIBÉLULA · Documento maestro v1.1 · 04-12-2026

LIBÉLULA  |  DOCUMENTO MAESTRO

LIBÉLULA

DOCUMENTO MAESTRO — REVISIÓN 1.1

Actualización de decisiones funcionales, criterios técnicos y hoja de ruta

Fecha de revisión: 4 de diciembre de 2026

Esta revisión conserva íntegramente la versión 1.0 como antecedente. Las decisiones y aclaraciones de este anexo tienen prioridad sobre cualquier texto contradictorio de la versión 1.0. No implica que el código haya sido modificado ni que las reglas matemáticas estén clínicamente validadas.

1. Control de versiones y precedencia

La versión 1.0 se mantiene como registro histórico. Para el trabajo futuro se aplican las decisiones confirmadas en esta revisión 1.1. Si una sección de v1.0 contradice este anexo, prevalece este anexo. Las decisiones aún no resueltas siguen marcadas como pendientes.

2. Decisiones funcionales confirmadas

2.1. Componentes del cálculo

El cálculo mantiene componentes independientes: bolo correspondiente a carbohidratos y componente de corrección por glucemia. La IOB se presenta exclusivamente como información independiente; no se suma ni se resta automáticamente del resultado del bolo.

La fórmula funcional acordada para el resultado cuando ambos componentes están disponibles es: bolo total = componente de carbohidratos + componente de corrección. Una corrección negativa se limita a cero y nunca reduce el componente de carbohidratos. Un cero calculado se distingue de un componente desconocido, pendiente o bloqueado.

2.2. Redondeo de la dosis presentada

Se conserva la precisión interna durante los cálculos. El redondeo se aplica únicamente al resultado presentado al usuario. Se adopta redondeo convencional: fracciones iguales o superiores a 0,5 suben a la unidad siguiente; fracciones inferiores a 0,5 bajan.

Valor calculado

Valor mostrado (step_u = 1 U)

2,4 U

2 U

2,5 U

3 U

2,8 U

3 U

3,4 U

3 U

3,5 U

4 U

La compatibilidad del incremento de redondeo con el dispositivo de administración debe mostrarse como advertencia y verificarse por separado. El ejemplo de step_u = 1 U es una regla matemática de presentación, no una indicación sobre qué incremento debe utilizarse.

2.3. Validación de parámetros

Se separan dos niveles:

• Validación técnica estricta: impide valores imposibles o incoherentes, valores negativos cuando no correspondan, divisores iguales a cero, NaN e infinito.

• Validación de plausibilidad: advierte cuando un valor se encuentra fuera de rangos habituales u orientativos. La advertencia no convierte promedios poblacionales en parámetros personales ni sustituye las indicaciones del equipo médico. La configuración excepcional requiere confirmación explícita y trazabilidad.

Los parámetros personales solo se configuran conforme a las indicaciones del equipo médico. Las referencias generales, si se incorporan, deben mantenerse separadas, indicar fuente y fecha, y no activarse automáticamente.

2.4. Límites de dosis

Los límites configurados generan advertencias, no bloqueos automáticos. La interfaz debe explicar claramente que se superó el límite y solicitar confirmación antes de continuar. La confirmación no significa que la dosis sea segura ni constituye una validación clínica.

2.5. Modelo FoodEntry

Cada alimento o componente de comida debe poder conservar un intervalo de carbohidratos y la procedencia de la estimación. Se propone el siguiente modelo conceptual:

name / description: nombre o descripción del alimento.

quantity y unit: cantidad y unidad de medida.

carbs_min_g: carbohidratos mínimos estimados, en gramos.

carbs_estimated_g: estimación central de carbohidratos, en gramos.

carbs_max_g: carbohidratos máximos estimados, en gramos.

source: origen del dato (manual, biblioteca, fotografía o IA).

estimation_method: método utilizado para estimar.

confidence: nivel de confianza, cuando esté disponible.

verification_status: estado de revisión/verificación por el usuario.

Cuando los tres valores estén disponibles debe cumplirse: carbs_min_g ≤ carbs_estimated_g ≤ carbs_max_g. Los valores desconocidos se conservan como nulos/ausentes y no se sustituyen por cero. Una estimación automática no se presenta como dato confirmado. El usuario debe poder revisar y corregir la información antes de utilizarla.

Ejemplo ilustrativo: mínimo 38 g, estimación central 43 g y máximo 48 g. Este ejemplo describe el formato, no una estimación nutricional real.

3. Reglas de IOB y presentación

La IOB corresponde a insulina rápida activa y se mantiene independiente de la insulina basal. El modelo lineal de cuatro horas descrito en v1.0 es una simplificación matemática inicial, no una curva farmacológica validada ni una recomendación terapéutica. La IOB no puede ser negativa.

La interfaz principal puede mostrar un decimal y el detalle de IOB dos decimales. La precisión interna no debe reemplazarse por los valores redondeados visualmente. La escala cromática de IOB es únicamente visual y no constituye una clasificación clínica.

4. Estados, datos ausentes y resultados parciales

Los estados de cada componente son independientes: calculado, pendiente de información o bloqueado. Se distingue explícitamente entre cero, dato desconocido, dato omitido y dato pendiente. Un resultado parcial solo puede mostrarse cuando el componente restante está pendiente o no fue ingresado y ninguna regla de seguridad impide continuar. Un componente bloqueado no puede eludirse mostrando un resultado parcial.

5. Criterios técnicos para React

La fase de aplicación web comienza con una interfaz React dentro de app/. La primera entrega será un esqueleto funcional y verificable, no una calculadora de dosis lista para uso terapéutico.

Mantener scripts/calc_core.py y sus pruebas sin cambios durante el primer arranque de React.

No duplicar la lógica de cálculo en JavaScript/TypeScript mientras no se haya decidido cómo compartir una única fuente de verdad entre la interfaz y el motor Python.

Construir primero estructura, navegación y componentes de interfaz con datos de demostración claramente identificados.

No conectar todavía API, base de datos, sincronización, fotografías ni servicios externos.

Definir criterios de aceptación y revisar cada etapa antes de avanzar.

No introducir datos médicos reales en demostraciones o pruebas de interfaz.

6. Hoja de ruta actualizada

Fase

Resultado esperado

Estado actualizado

0. Preparación del Mac

Herramientas básicas y GitHub

Completada según comprobaciones anteriores

1. Repositorio

Estructura inicial

Creada parcialmente; revisar estado real

2. Núcleo de cálculo

Auditoría, especificación y pruebas

En auditoría; reglas funcionales actualizadas

3. Aplicación web

React, navegación y datos locales

Por iniciar: preparar entorno y scaffold

4. Importador mySugr

Importación y conciliación de Excel

Pendiente

5. Despliegue

Aplicación web instalable

Pendiente

6. API y respaldo

FastAPI, base de datos y sincronización

Pendiente; arquitectura por definir

7. Análisis e informes

Patrones e informes

Pendiente

8. Fotos, recetas y Apple Salud

Integraciones adicionales

Pendiente

7. Próximo paso inmediato: preparación de React

Antes de instalar dependencias o crear archivos, comprobar desde Terminal que el usuario está en la carpeta raíz del repositorio libelula y revisar el estado del repositorio.

pwd

git status --short --branch

node -v

npm -v

ls

Con esas salidas se confirmará la versión de Node/npm, la ubicación y el estado de Git. Luego se decidirá el comando de inicialización de React dentro de app/, evitando sobrescribir archivos existentes. No ejecutar instalaciones ni cambios hasta revisar esas comprobaciones.

8. Pendientes que siguen abiertos

Definir la arquitectura para compartir el núcleo de cálculo Python con React sin duplicar reglas.

Completar criterios de aceptación y pruebas del motor de cálculo.

Revisar reglas de glucemia baja, cetonas, historiales incompletos y zonas horarias.

Definir almacenamiento local, exportación, respaldo, privacidad y sincronización.

Determinar qué información se almacenará en el dispositivo y qué, si algo, se enviará a servicios externos.

9. Principio de seguridad y autorización

Libélula es un proyecto personal de registro y apoyo. Los cálculos relacionados con insulina no deben considerarse aptos para decisiones terapéuticas reales hasta que sus reglas y comportamiento hayan sido revisados y validados clínicamente. La IA debe explicar, proponer y esperar autorización expresa antes de modificar código, archivos o repositorios.


-----------
React + TypeScript instalados.
Vite 8.4.1 operativo.
Rolldown carga correctamente.
Servidor local disponible en http://localhost:5173/.