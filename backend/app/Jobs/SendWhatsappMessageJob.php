<?php

namespace App\Jobs;

use App\Models\Client;
use App\Services\WhatsappService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class SendWhatsappMessageJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public function __construct(
        public readonly int $clientId,
        public readonly string $message,
        public readonly ?string $mediaUrl = null,
        public readonly ?string $templateName = null,
        public readonly ?string $templateLang = null,
    ) {
    }

    public function handle(WhatsappService $whatsapp): void
    {
        $client = Client::find($this->clientId);
        if (! $client) {
            return;
        }

        $whatsapp->sendToClient(
            $client,
            $this->message,
            $this->mediaUrl,
            $this->templateName,
            $this->templateLang
        );
    }
}
