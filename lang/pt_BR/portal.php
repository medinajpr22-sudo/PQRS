<?php

/*
| Textos do portal público e dos e-mails ao cidadão (português do Brasil).
| Ver lang/es/portal.php.
*/

return [
    'types' => [
        'peticion' => [
            'label' => 'Solicitação',
            'description' => 'Pedido pelo qual uma pessoa, por interesse geral ou particular, solicita a intervenção da entidade para resolver uma situação, prestar um serviço, obter informações ou cópias de documentos, entre outros.',
        ],
        'derecho_peticion' => [
            'label' => 'Direito de petição',
            'description' => 'Solicitação formal que invoca o direito constitucional de petição e deve ser respondida no prazo legal.',
        ],
        'queja' => [
            'label' => 'Queixa',
            'description' => 'Manifestação de insatisfação com a conduta de um funcionário da entidade.',
        ],
        'reclamo' => [
            'label' => 'Reclamação',
            'description' => 'Os usuários manifestam sua insatisfação com a prestação de um serviço ou a entrega de um produto da entidade.',
        ],
        'sugerencia' => [
            'label' => 'Sugestão',
            'description' => 'Recomendação ou proposta para melhorar a prestação dos serviços da entidade.',
        ],
        'felicitacion' => [
            'label' => 'Elogio',
            'description' => 'Opiniões ou palavras que reconhecem um trabalho realizado, um serviço ou uma pessoa em particular.',
        ],
        'denuncia' => [
            'label' => 'Denúncia',
            'description' => 'Relato de condutas irregulares ou possíveis atos de corrupção.',
        ],
        'tutela' => [
            'label' => 'Tutela (ação constitucional)',
            'description' => 'Ação de proteção de um direito fundamental notificada à entidade por um juiz.',
        ],
    ],

    'theme' => [
        'hero_title' => 'Solicitações, queixas, reclamações, sugestões e elogios',
        'hero_subtitle' => 'Na :company queremos ouvir você. Registre sua solicitação e acompanhe online.',
        'hero_subtitle_generic' => 'Registre sua solicitação e acompanhe online.',
        'privacy_text' => 'Autorizo o tratamento dos meus dados pessoais conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018) e a política de privacidade da empresa.',
    ],

    'status' => [
        'radicada' => 'Registrada',
        'en_tramite' => 'Em andamento',
        'respondida' => 'Respondida',
        'cerrada' => 'Concluída',
    ],

    'risk' => [
        'simple' => [
            'label' => 'Risco simples',
            'title' => 'Sem risco iminente',
            'description' => 'Insatisfação com o serviço, sem risco iminente para a vida ou a integridade do usuário, sem afetar populações vulneráveis e sem grande impacto no setor.',
        ],
        'priorizado' => [
            'label' => 'Risco priorizado',
            'title' => 'Risco à integridade',
            'description' => 'Envolve algum risco à integridade das pessoas, afeta populações vulneráveis ou causa grande impacto no sistema de saúde.',
        ],
        'vital' => [
            'label' => 'Risco vital',
            'title' => 'Risco iminente',
            'description' => 'Envolve risco iminente para a vida ou a integridade da pessoa: uma condição clínica de risco vital, ou que pode piorar rapidamente sem o atendimento necessário em curto prazo.',
        ],
        'vital_menor' => [
            'label' => 'Risco vital (menor de idade)',
            'title' => 'Risco iminente para um menor',
            'description' => 'Risco iminente para a vida ou a integridade de uma criança ou adolescente (menor de 18 anos). É atendido antes de todos os demais.',
        ],
    ],

    'documents' => [
        'requester' => [
            'CPF' => 'CPF',
            'RG' => 'RG',
            'CNPJ' => 'CNPJ',
            'PA' => 'Passaporte',
            'RNE' => 'RNE / CRNM (estrangeiro)',
        ],
        'patient' => [
            'CPF' => 'CPF',
            'RG' => 'RG',
            'CN' => 'Certidão de nascimento',
            'PA' => 'Passaporte',
            'RNE' => 'RNE / CRNM (estrangeiro)',
        ],
        'default' => 'CPF',
    ],

    'regimes' => [
        'contributivo' => 'Plano de saúde (convênio)',
        'subsidiado' => 'SUS',
        'especial' => 'Regime especial',
        'particular' => 'Particular',
    ],

    'attributes' => [
        'type' => 'tipo de solicitação',
        'sede_id' => 'unidade',
        'risk_level' => 'nível de risco',
        'requester_name' => 'nome completo',
        'requester_email' => 'e-mail',
        'requester_phone' => 'telefone',
        'requester_document_type' => 'tipo de documento',
        'requester_document' => 'número do documento',
        'requester_is_affected' => 'quem recebeu o atendimento',
        'requester_relationship' => 'parentesco',
        'affected_name' => 'nome do paciente',
        'affected_document_type' => 'tipo de documento do paciente',
        'affected_document' => 'número do documento do paciente',
        'affected_phone' => 'telefone do paciente',
        'affected_email' => 'e-mail do paciente',
        'eps' => 'operadora de saúde',
        'health_regime' => 'tipo de cobertura',
        'service' => 'serviço recebido',
        'attended_on' => 'data do atendimento',
        'subject' => 'assunto',
        'description' => 'descrição',
        'privacy' => 'autorização de tratamento de dados',
        'attachments' => 'anexos',
        'attachments_item' => 'arquivo anexo',
        'radicado' => 'número de protocolo',
        'tracking' => 'e-mail ou código de consulta',
    ],

    'validation' => [
        'email_typo' => 'Verifique o :attribute: você quis dizer «:suggestion»?',
        'email_invalid' => 'Verifique o :attribute: não parece um e-mail válido (deve ser como nome@gmail.com).',
        'email_domain' => 'Verifique o :attribute: o domínio «:domain» não existe ou não recebe e-mails.',
        'files_max_one' => 'Você pode anexar no máximo :count arquivo.',
        'files_max_many' => 'Você pode anexar no máximo :count arquivos.',
        'file_too_big' => 'Cada arquivo pode ter no máximo :size. Reduza o tamanho (por exemplo, salvando como PDF compactado) e tente novamente.',
        'file_upload_failed' => 'Um arquivo não pôde ser enviado: talvez tenha mais de :size, o máximo por arquivo.',
        'file_types' => 'Somente arquivos :types são aceitos.',
        'file_invalid' => 'Um dos anexos não é um arquivo válido.',
        'doc_alphanumeric' => 'O :attribute só pode conter letras e números.',
        'doc_nit' => 'O :attribute só pode conter números e o dígito verificador.',
        'doc_numeric' => 'O :attribute só pode conter números, sem letras.',
        'robot' => 'Não conseguimos verificar que você não é um robô. Recarregue a página e tente novamente.',
        'captcha_required' => 'Marque a caixa «Não sou um robô».',
        'captcha_invalid' => 'A verificação expirou ou não é válida. Marque novamente «Não sou um robô».',
        'captcha_used' => 'Esta verificação já foi usada. Marque novamente «Não sou um robô».',
        'affected_required' => 'Informe quem recebeu o atendimento.',
        'attended_future' => 'A data do atendimento não pode ser posterior a hoje.',
        'tracking_not_found' => 'Não encontramos uma solicitação com esse número de protocolo e e-mail (ou código de consulta).',
        'too_many' => 'Muitas tentativas. Tente novamente em :minutes minutos.',
    ],

    'activity' => [
        'created' => 'Solicitação registrada pelo portal web.',
        'created_anonymous' => 'Solicitação anônima registrada pelo portal web.',
        'status_changed' => 'Status alterado de «:from» para «:to».',
        'type_changed' => 'Solicitação reclassificada de «:from» para «:to».',
        'reason' => 'Motivo: :reason',
    ],

    'mail' => [
        'hello' => 'Olá, :name,',
        'hello_generic' => 'Olá!',
        'regards' => 'Atenciosamente,',
        'footer_system' => 'Sistema de atendimento ao cidadão',
        'footer_auto' => 'Esta é uma mensagem automática da plataforma de atendimento.',
        'button_fallback' => 'Se o botão «:action» não funcionar, copie e cole este link no seu navegador:',
        'received' => [
            'subject' => 'Protocolo :radicado – Recebemos sua solicitação',
            'intro' => 'Recebemos sua solicitação e ela já está com a nossa equipe. Guarde este número: com ele você pode consultar o status a qualquer momento.',
            'radicado' => 'Número de protocolo',
            'type' => 'Tipo',
            'sede' => 'Unidade',
            'subject_label' => 'Assunto',
            'created' => 'Registrada em',
            'due' => 'Resposta até',
            'action' => 'Consultar status',
            'outro' => 'Avisaremos você por este mesmo meio quando tivermos uma resposta.',
        ],
        'responded' => [
            'subject' => 'Resposta à sua solicitação :radicado',
            'intro' => 'Já temos uma resposta para sua solicitação. Veja o que nossa equipe respondeu:',
            'radicado' => 'Protocolo',
            'subject_label' => 'Assunto',
            'attached_one' => 'Anexamos o arquivo da resposta.',
            'attached_many' => 'Anexamos os arquivos da resposta.',
            'attached_portal' => 'A resposta inclui anexos: você pode baixá-los ao consultar seu protocolo.',
            'action' => 'Consultar minha solicitação',
            'outro' => 'Se tiver alguma dúvida sobre esta resposta, você pode registrar uma nova solicitação no nosso portal.',
        ],
    ],
];
