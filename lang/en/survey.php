<?php

// Default texts of the satisfaction survey (each company can change them).
return [
    'title' => 'Satisfaction survey',
    'intro' => 'Your opinion helps us improve. It takes less than two minutes and it is anonymous.',
    'thanks' => 'Thank you for your answers! Your opinion helps us improve our care.',
    'fields' => [
        'sede' => 'location',
        'eps' => 'health insurer',
        'program' => 'program',
        'question' => 'question :number',
    ],
    'validation' => [
        'required' => 'Please answer this question.',
        'choose' => 'Please choose your :field.',
    ],
    'questions' => [
        'experience' => [
            'label' => 'Overall, how would you rate your experience with the services you received at the unit?',
            'help' => '',
        ],
        'recommend' => [
            'label' => 'If a relative or friend needed one of our services, how likely is it that you would recommend us?',
            'help' => '0 = not at all likely, 10 = extremely likely.',
        ],
        'rights' => [
            'label' => 'Were you informed of your rights and duties as a patient?',
            'help' => '',
        ],
        'humanization' => [
            'label' => 'Do you feel we serve with heart, putting ourselves in your place to understand your needs as our own?',
            'help' => '',
        ],
        'humanization_program' => [
            'label' => 'How satisfied are you with our humanization program?',
            'help' => 'Birthdays, patient of the month, music and games week, campaigns.',
        ],
        'pharmacy' => [
            'label' => 'How would you rate the kindness and service of our pharmacy?',
            'help' => '',
        ],
        'observations' => [
            'label' => 'Comments or suggestions',
            'help' => 'Optional. Tell us what we can improve or what you liked.',
        ],
    ],
];
