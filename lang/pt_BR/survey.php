<?php

// Textos padrão da pesquisa de satisfação (cada empresa pode alterá-los).
return [
    'title' => 'Pesquisa de satisfação',
    'intro' => 'Sua opinião nos ajuda a melhorar. Responder leva menos de dois minutos e é anônimo.',
    'thanks' => 'Obrigado por responder! Sua opinião nos ajuda a melhorar o atendimento.',
    'fields' => [
        'sede' => 'unidade',
        'eps' => 'convênio',
        'program' => 'programa',
        'question' => 'pergunta :number',
    ],
    'validation' => [
        'required' => 'Responda esta pergunta.',
        'choose' => 'Selecione o campo «:field».',
    ],
    'questions' => [
        'experience' => [
            'label' => 'De modo geral, como você avalia sua experiência com os serviços recebidos na unidade?',
            'help' => '',
        ],
        'recommend' => [
            'label' => 'Se um familiar ou amigo precisasse de algum serviço da nossa instituição, qual a probabilidade de você nos recomendar?',
            'help' => '0 = nada provável, 10 = com certeza.',
        ],
        'rights' => [
            'label' => 'Você foi informado sobre seus direitos e deveres como paciente?',
            'help' => '',
        ],
        'humanization' => [
            'label' => 'Você sente que atendemos com o coração, nos colocando no seu lugar para entender suas necessidades como nossas?',
            'help' => '',
        ],
        'humanization_program' => [
            'label' => 'Qual o seu nível de satisfação com nosso programa de humanização?',
            'help' => 'Aniversários, paciente do mês, semana da música e dos jogos, campanhas.',
        ],
        'pharmacy' => [
            'label' => 'Como você avalia a gentileza e o atendimento do serviço farmacêutico da instituição?',
            'help' => '',
        ],
        'observations' => [
            'label' => 'Observações ou sugestões',
            'help' => 'Opcional. Conte o que podemos melhorar ou o que você gostou.',
        ],
    ],
];
