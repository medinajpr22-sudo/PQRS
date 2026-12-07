<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    /*
    | Inicio de sesión con Microsoft (Entra ID) en el panel central y en el
    | de cada empresa. Por defecto usa el mismo registro de aplicación que
    | el correo (MICROSOFT_GRAPH_*), con el permiso delegado User.Read y la
    | URL de retorno <APP_URL>/auth/microsoft/callback. Ver docs/ENTRA-ID.md.
    */
    'microsoft_login' => [
        'enabled' => (bool) env('MICROSOFT_LOGIN_ENABLED', false),
        // Id del directorio de tu organización (solo sus cuentas) u
        // «organizations» (cuentas de trabajo de cualquier organización).
        'tenant' => env('MICROSOFT_LOGIN_TENANT', env('MICROSOFT_GRAPH_TENANT_ID', 'organizations')),
        'client_id' => env('MICROSOFT_LOGIN_CLIENT_ID', env('MICROSOFT_GRAPH_CLIENT_ID')),
        'client_secret' => env('MICROSOFT_LOGIN_CLIENT_SECRET', env('MICROSOFT_GRAPH_CLIENT_SECRET')),
        // Si se deja vacío: <APP_URL>/auth/microsoft/callback (dominio central).
        'redirect' => env('MICROSOFT_LOGIN_REDIRECT_URI'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
