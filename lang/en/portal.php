<?php

/*
| Public portal and citizen e-mail texts (English). See lang/es/portal.php.
*/

return [
    'types' => [
        'peticion' => [
            'label' => 'Request',
            'description' => 'A request in which a person, for general or personal reasons, asks the organization to resolve a situation, provide a service or information, or supply copies of documents, among others.',
        ],
        'derecho_peticion' => [
            'label' => 'Right of petition',
            'description' => 'A formal request invoking the constitutional right of petition, which must be answered on the merits within the legal term.',
        ],
        'queja' => [
            'label' => 'Complaint',
            'description' => 'A statement expressing dissatisfaction with the conduct of a member of staff.',
        ],
        'reclamo' => [
            'label' => 'Claim',
            'description' => 'Users report their dissatisfaction with a service provided or a product delivered by the organization.',
        ],
        'sugerencia' => [
            'label' => 'Suggestion',
            'description' => 'A recommendation or proposal to improve the services provided by the organization.',
        ],
        'felicitacion' => [
            'label' => 'Compliment',
            'description' => 'Opinions or words that recognize work done, a service or a particular person.',
        ],
        'denuncia' => [
            'label' => 'Report',
            'description' => 'A report of irregular conduct or possible acts of corruption.',
        ],
        'tutela' => [
            'label' => 'Tutela (constitutional action)',
            'description' => 'A constitutional protection action notified to the organization by a judge to protect a fundamental right.',
        ],
    ],

    'theme' => [
        'hero_title' => 'Requests, complaints, claims, suggestions and compliments',
        'hero_subtitle' => 'At :company we want to hear from you. Submit your request and track it online.',
        'hero_subtitle_generic' => 'Submit your request and track it online.',
        'privacy_text' => 'I authorize the processing of my personal data in accordance with the applicable data protection law and the company\'s privacy policy.',
    ],

    'status' => [
        'radicada' => 'Submitted',
        'en_tramite' => 'In progress',
        'respondida' => 'Answered',
        'cerrada' => 'Completed',
    ],

    'risk' => [
        'simple' => [
            'label' => 'Low risk',
            'title' => 'No imminent risk',
            'description' => 'Dissatisfaction with the service, with no imminent risk to the user\'s life or safety, not affecting vulnerable people and with no major impact.',
        ],
        'priorizado' => [
            'label' => 'Priority risk',
            'title' => 'Risk to wellbeing',
            'description' => 'Involves some risk to people\'s wellbeing, affects vulnerable people or has a major impact on the health system.',
        ],
        'vital' => [
            'label' => 'Life-threatening',
            'title' => 'Imminent risk',
            'description' => 'Involves an imminent risk to the person\'s life or safety: a life-threatening condition, or one that could quickly worsen without the required care in the short term.',
        ],
        'vital_menor' => [
            'label' => 'Life-threatening (minor)',
            'title' => 'Imminent risk to a minor',
            'description' => 'Imminent risk to the life or safety of a child or teenager (under 18). It is handled before any other request.',
        ],
    ],

    'documents' => [
        'requester' => [
            'ID' => 'National ID',
            'PA' => 'Passport',
            'DL' => 'Driver\'s license',
            'TAX' => 'Tax ID (companies)',
        ],
        'patient' => [
            'ID' => 'National ID',
            'PA' => 'Passport',
            'DL' => 'Driver\'s license',
            'BC' => 'Birth certificate',
        ],
        'default' => 'ID',
    ],

    'regimes' => [
        'contributivo' => 'Private insurance',
        'subsidiado' => 'Public health system',
        'especial' => 'Special plan',
        'particular' => 'Self-pay',
    ],

    'attributes' => [
        'type' => 'request type',
        'sede_id' => 'location',
        'risk_level' => 'risk level',
        'requester_name' => 'full name',
        'requester_email' => 'email',
        'requester_phone' => 'phone',
        'requester_document_type' => 'document type',
        'requester_document' => 'document number',
        'requester_is_affected' => 'who received the service',
        'requester_relationship' => 'relationship',
        'affected_name' => 'patient name',
        'affected_document_type' => 'patient document type',
        'affected_document' => 'patient document number',
        'affected_phone' => 'patient phone',
        'affected_email' => 'patient email',
        'eps' => 'health insurer',
        'health_regime' => 'coverage',
        'service' => 'service received',
        'attended_on' => 'date of care',
        'subject' => 'subject',
        'description' => 'description',
        'privacy' => 'data processing authorization',
        'attachments' => 'attachments',
        'attachments_item' => 'attached file',
        'radicado' => 'reference number',
        'tracking' => 'email or tracking code',
    ],

    'validation' => [
        'email_typo' => 'Check the :attribute: did you mean «:suggestion»?',
        'email_invalid' => 'Check the :attribute: it doesn\'t look like a valid email (it should look like name@gmail.com).',
        'email_domain' => 'Check the :attribute: the domain «:domain» doesn\'t exist or doesn\'t receive email.',
        'files_max_one' => 'You can attach up to :count file.',
        'files_max_many' => 'You can attach up to :count files.',
        'file_too_big' => 'Each file can be at most :size. Reduce its size (for example, by saving it as a compressed PDF) and try again.',
        'file_upload_failed' => 'A file could not be uploaded: it may be larger than :size, the maximum per file.',
        'file_types' => 'Only :types files are accepted.',
        'file_invalid' => 'One of the attachments is not a valid file.',
        'doc_alphanumeric' => 'The :attribute may only contain letters and numbers.',
        'doc_nit' => 'The :attribute may only contain numbers and the check digit.',
        'doc_numeric' => 'The :attribute may only contain numbers, no letters.',
        'robot' => 'We couldn\'t verify that you\'re not a robot. Reload the page and try again.',
        'captcha_required' => 'Tick the «I\'m not a robot» box.',
        'captcha_invalid' => 'The verification expired or is not valid. Tick «I\'m not a robot» again.',
        'captcha_used' => 'This verification was already used. Tick «I\'m not a robot» again.',
        'affected_required' => 'Tell us who received the service.',
        'attended_future' => 'The date of care can\'t be later than today.',
        'tracking_not_found' => 'We couldn\'t find a request with that reference number and email (or tracking code).',
        'too_many' => 'Too many attempts. Try again in :minutes minutes.',
    ],

    'activity' => [
        'created' => 'Request submitted through the web portal.',
        'created_anonymous' => 'Anonymous request submitted through the web portal.',
        'status_changed' => 'Status changed from «:from» to «:to».',
        'type_changed' => 'Request reclassified from «:from» to «:to».',
        'reason' => 'Reason: :reason',
    ],

    'mail' => [
        'hello' => 'Hello :name,',
        'hello_generic' => 'Hello!',
        'regards' => 'Kind regards,',
        'footer_system' => 'Customer feedback system',
        'footer_auto' => 'This is an automatic message from the customer feedback platform.',
        'button_fallback' => 'If the «:action» button doesn\'t work, copy and paste this link into your browser:',
        'received' => [
            'subject' => 'Reference :radicado – We received your request',
            'intro' => 'We received your request and our team is already on it. Keep this number: you can use it to check the status at any time.',
            'radicado' => 'Reference number',
            'type' => 'Type',
            'sede' => 'Location',
            'subject_label' => 'Subject',
            'created' => 'Submitted on',
            'due' => 'Answer by',
            'action' => 'Check status',
            'outro' => 'We\'ll let you know here as soon as we have an answer.',
        ],
        'responded' => [
            'subject' => 'Answer to your request :radicado',
            'intro' => 'We have an answer to your request. Here is what our team says:',
            'radicado' => 'Reference',
            'subject_label' => 'Subject',
            'attached_one' => 'The answer\'s file is attached.',
            'attached_many' => 'The answer\'s files are attached.',
            'attached_portal' => 'The answer includes attachments: you can download them when you check your reference number.',
            'action' => 'View my request',
            'outro' => 'If you have any questions about this answer, you can submit a new request on our portal.',
        ],
    ],
];
