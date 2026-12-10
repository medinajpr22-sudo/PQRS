<?php

// Textos por defecto de la encuesta de satisfacción (la empresa los puede cambiar).
return [
    'title' => 'Encuesta de satisfacción',
    'intro' => 'Tu opinión nos ayuda a mejorar. Responder toma menos de dos minutos y es anónimo.',
    'thanks' => '¡Gracias por responder! Tu opinión nos ayuda a mejorar la atención.',
    'fields' => [
        'sede' => 'sede',
        'eps' => 'EPS',
        'program' => 'programa',
        'question' => 'pregunta :number',
    ],
    'validation' => [
        'required' => 'Responde esta pregunta.',
        'choose' => 'Elige tu :field.',
    ],
    'questions' => [
        'experience' => [
            'label' => 'En general, ¿cómo califica su experiencia con los servicios recibidos en la unidad renal?',
            'help' => '',
        ],
        'recommend' => [
            'label' => 'En caso de que un familiar o amigo necesitara algún servicio de nuestra institución, ¿qué tan probable es que se la recomiende?',
            'help' => '0 = nada probable, 10 = totalmente seguro.',
        ],
        'rights' => [
            'label' => '¿Se le dieron a conocer sus derechos y deberes como usuario?',
            'help' => '',
        ],
        'humanization' => [
            'label' => '¿Siente que servimos con el alma, que somos capaces de ponernos en su lugar para entender sus necesidades y asumirlas como propias?',
            'help' => '',
        ],
        'humanization_program' => [
            'label' => '¿Qué tan satisfecho está con nuestro programa de humanización?',
            'help' => 'Cumpleaños, paciente del mes, semana de la música y los juegos, campañas.',
        ],
        'pharmacy' => [
            'label' => '¿Cómo califica la amabilidad y la atención del servicio farmacéutico de la institución?',
            'help' => '',
        ],
        'observations' => [
            'label' => 'Observaciones o sugerencias',
            'help' => 'Opcional. Cuéntenos qué podemos mejorar o qué le gustó.',
        ],
    ],
];
