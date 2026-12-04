@php($brand = \App\Support\MailBranding::current())
<x-mail::layout>
{{-- Encabezado con el color de la empresa --}}
<x-slot:header>
<x-mail::header :url="$brand['url']">
{{ $brand['name'] }}
</x-mail::header>
</x-slot:header>

{{-- Cuerpo --}}
{!! $slot !!}

{{-- Texto pequeño bajo el contenido --}}
@isset($subcopy)
<x-slot:subcopy>
<x-mail::subcopy>
{!! $subcopy !!}
</x-mail::subcopy>
</x-slot:subcopy>
@endisset

{{-- Pie --}}
<x-slot:footer>
<x-mail::footer>
**{{ $brand['name'] }}** · {{ __('portal.mail.footer_system') }}<br>
{{ __('portal.mail.footer_auto') }}<br>
© {{ date('Y') }} {{ $brand['name'] }}
</x-mail::footer>
</x-slot:footer>
</x-mail::layout>
