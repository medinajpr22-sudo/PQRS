<?php

/*
|--------------------------------------------------------------------------
| Textos del portal público y de los correos al ciudadano (español)
|--------------------------------------------------------------------------
|
| Cada empresa tiene un idioma (ver App\Support\Locales). El portal y los
| correos al ciudadano usan este archivo en ese idioma. El panel
| administrativo sigue en español.
|
*/

return [
    'types' => [
        'peticion' => [
            'label' => 'Petición',
            'description' => 'Mediante la cual una persona, por motivos de interés general o particular, solicita la intervención de la entidad para la resolución de una situación, la prestación de un servicio, la información o el requerimiento de copia de documentos, entre otros.',
        ],
        'derecho_peticion' => [
            'label' => 'Derecho de petición',
            'description' => 'Solicitud formal que invoca el artículo 23 de la Constitución para obtener una respuesta de fondo dentro del término legal.',
        ],
        'queja' => [
            'label' => 'Queja',
            'description' => 'Manifestación de una persona, a través de la cual expresa inconformidad con el actuar de un funcionario de la entidad.',
        ],
        'reclamo' => [
            'label' => 'Reclamo',
            'description' => 'Los usuarios dan a conocer su insatisfacción con la prestación de un servicio o la entrega de un producto de la entidad.',
        ],
        'sugerencia' => [
            'label' => 'Sugerencia',
            'description' => 'Recomendación o propuesta que se formula para el mejoramiento de la prestación de los servicios a cargo de la entidad.',
        ],
        'felicitacion' => [
            'label' => 'Felicitación',
            'description' => 'Opiniones o palabras que enaltecen una labor realizada, un servicio o una persona en particular.',
        ],
        'denuncia' => [
            'label' => 'Denuncia',
            'description' => 'Reporte de conductas irregulares o posibles actos de corrupción.',
        ],
        'tutela' => [
            'label' => 'Tutela',
            'description' => 'Acción de tutela notificada a la entidad por un juez, para la protección de un derecho fundamental.',
        ],
    ],

    'theme' => [
        'hero_title' => 'Peticiones, quejas, reclamos, sugerencias y felicitaciones',
        'hero_subtitle' => 'En :company queremos escucharte. Radica tu solicitud y haz seguimiento en línea.',
        'hero_subtitle_generic' => 'Radica tu solicitud y haz seguimiento en línea.',
        'privacy_text' => 'Autorizo el tratamiento de mis datos personales conforme a la Ley 1581 de 2012 y la política de tratamiento de datos de la empresa.',
    ],

    'status' => [
        'radicada' => 'Radicada',
        'en_tramite' => 'En trámite',
        'respondida' => 'Respondida',
        'cerrada' => 'Terminada',
    ],

    'risk' => [
        'simple' => [
            'label' => 'Riesgo simple',
            'title' => 'Sin riesgo inminente',
            'description' => 'Insatisfacción con el servicio, sin riesgo inminente para la vida ni la integridad del usuario, sin afectar a población vulnerable y sin causar gran impacto en el sector.',
        ],
        'priorizado' => [
            'label' => 'Riesgo priorizado',
            'title' => 'Riesgo para la integridad',
            'description' => 'Involucra algún riesgo para la integridad de las personas, afecta a poblaciones vulnerables o causa gran impacto en el Sistema General de Seguridad Social en Salud o en el sector salud.',
        ],
        'vital' => [
            'label' => 'Riesgo vital',
            'title' => 'Riesgo inminente',
            'description' => 'Involucra un riesgo inminente para la vida o la integridad de la persona: una condición clínica de riesgo vital, o una condición que, sin el servicio requerido en el corto plazo, podría deteriorarse rápidamente.',
        ],
        'vital_menor' => [
            'label' => 'Riesgo vital (menor de edad)',
            'title' => 'Riesgo inminente para un menor',
            'description' => 'Riesgo inminente para la vida o la integridad de un niño, niña o adolescente (menor de 18 años). Se atiende antes que todos los demás.',
        ],
    ],

    // Documentos de identidad del país. Los que llevan letras se
    // marcan en App\Rules\DocumentNumber::ALPHANUMERIC.
    'documents' => [
        'requester' => [
            'CC' => 'Cédula de ciudadanía',
            'CE' => 'Cédula de extranjería',
            'NIT' => 'NIT',
            'PA' => 'Pasaporte',
            'TI' => 'Tarjeta de identidad',
            'PPT' => 'Permiso por protección temporal',
        ],
        'patient' => [
            'CC' => 'Cédula de ciudadanía',
            'TI' => 'Tarjeta de identidad',
            'RC' => 'Registro civil',
            'CE' => 'Cédula de extranjería',
            'PA' => 'Pasaporte',
            'PPT' => 'Permiso por protección temporal',
        ],
        'default' => 'CC',
    ],

    'regimes' => [
        'contributivo' => 'Contributivo',
        'subsidiado' => 'Subsidiado',
        'especial' => 'Especial o de excepción',
        'particular' => 'Particular (sin EPS)',
    ],

    'attributes' => [
        'type' => 'tipo de solicitud',
        'sede_id' => 'sede',
        'risk_level' => 'nivel de riesgo',
        'requester_name' => 'nombre completo',
        'requester_email' => 'correo electrónico',
        'requester_phone' => 'teléfono',
        'requester_document_type' => 'tipo de documento',
        'requester_document' => 'número de documento',
        'requester_is_affected' => 'quién recibió el servicio',
        'requester_relationship' => 'parentesco',
        'affected_name' => 'nombre del afectado',
        'affected_document_type' => 'tipo de documento del afectado',
        'affected_document' => 'número de documento del afectado',
        'affected_phone' => 'teléfono del afectado',
        'affected_email' => 'correo del afectado',
        'eps' => 'EPS',
        'health_regime' => 'régimen',
        'service' => 'servicio recibido',
        'attended_on' => 'fecha de atención',
        'subject' => 'asunto',
        'description' => 'descripción',
        'privacy' => 'autorización de tratamiento de datos',
        'attachments' => 'adjuntos',
        'attachments_item' => 'archivo adjunto',
        'radicado' => 'número de radicado',
        'tracking' => 'correo o código de consulta',
    ],

    'validation' => [
        'email_typo' => 'Revisa el :attribute: ¿quisiste decir «:suggestion»?',
        'email_invalid' => 'Revisa el :attribute: no parece un correo válido (debe ser como nombre@gmail.com).',
        'email_domain' => 'Revisa el :attribute: el dominio «:domain» no existe o no recibe correos.',
        'files_max_one' => 'Puedes adjuntar máximo :count archivo.',
        'files_max_many' => 'Puedes adjuntar máximo :count archivos.',
        'file_too_big' => 'Cada archivo puede pesar máximo :size. Reduce su tamaño (por ejemplo, guardándolo como PDF comprimido) e inténtalo de nuevo.',
        'file_upload_failed' => 'Un archivo no se pudo subir: puede que pese más de :size, el máximo por archivo.',
        'file_types' => 'Solo se aceptan archivos :types.',
        'file_invalid' => 'Uno de los adjuntos no es un archivo válido.',
        'doc_alphanumeric' => 'El :attribute solo puede tener letras y números.',
        'doc_nit' => 'El :attribute solo puede tener números y el dígito de verificación (p. ej. 900123456-7).',
        'doc_numeric' => 'El :attribute solo puede tener números, sin letras.',
        'robot' => 'No pudimos verificar que no eres un robot. Recarga la página e inténtalo de nuevo.',
        'captcha_required' => 'Marca la casilla «No soy un robot».',
        'captcha_invalid' => 'La verificación venció o no es válida. Marca de nuevo «No soy un robot».',
        'captcha_used' => 'Esta verificación ya se usó. Marca de nuevo «No soy un robot».',
        'affected_required' => 'Indica quién recibió el servicio.',
        'attended_future' => 'La fecha de atención no puede ser posterior a hoy.',
        'tracking_not_found' => 'No encontramos una solicitud con ese número de radicado y correo (o código de consulta).',
        'too_many' => 'Demasiados intentos. Vuelve a intentarlo en :minutes minutos.',
    ],

    'activity' => [
        'created' => 'Solicitud radicada a través del portal web.',
        'created_anonymous' => 'Solicitud anónima radicada a través del portal web.',
        'status_changed' => 'Estado cambiado de «:from» a «:to».',
        'type_changed' => 'Solicitud reclasificada de «:from» a «:to».',
        'reason' => 'Motivo: :reason',
    ],

    'mail' => [
        'hello' => 'Hola :name,',
        'hello_generic' => '¡Hola!',
        'regards' => 'Atentamente,',
        'footer_system' => 'Sistema de atención de PQRSF',
        'footer_auto' => 'Este es un mensaje automático de la plataforma de atención de PQRSF.',
        'button_fallback' => 'Si el botón «:action» no funciona, copia y pega este enlace en tu navegador:',
        'received' => [
            'subject' => 'Radicado :radicado – Hemos recibido tu solicitud',
            'intro' => 'Recibimos tu solicitud y ya está en manos de nuestro equipo. Guarda este número: con él puedes consultar su estado en cualquier momento.',
            'radicado' => 'Número de radicado',
            'type' => 'Tipo',
            'sede' => 'Sede',
            'subject_label' => 'Asunto',
            'created' => 'Radicada el',
            'due' => 'Respuesta a más tardar',
            'action' => 'Consultar estado',
            'outro' => 'Te avisaremos por este mismo medio cuando tengamos una respuesta.',
        ],
        'responded' => [
            'subject' => 'Respuesta a tu solicitud :radicado',
            'intro' => 'Ya tenemos respuesta para tu solicitud. Esto es lo que nuestro equipo te responde:',
            'radicado' => 'Radicado',
            'subject_label' => 'Asunto',
            'attached_one' => 'Adjuntamos el archivo de la respuesta.',
            'attached_many' => 'Adjuntamos los archivos de la respuesta.',
            'attached_portal' => 'La respuesta incluye archivos adjuntos: puedes descargarlos al consultar tu radicado.',
            'action' => 'Consultar mi solicitud',
            'outro' => 'Si tienes alguna duda sobre esta respuesta, puedes radicar una nueva solicitud en nuestro portal.',
        ],
    ],
];
