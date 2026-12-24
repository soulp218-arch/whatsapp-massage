<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserApiConnection extends Model
{
    protected $fillable = [
        'user_id',
        'mode',
        'whatsapp_provider',
        'meta_phone_number_id',
        'meta_waba_id',
        'meta_access_token',
        'meta_business_name',
        'meta_display_phone',
        'custom_api_url',
        'custom_api_token',
        'sms_provider',
        'sms_api_key',
        'sms_sender_id',
        'developer_api_key',
        'meta_connected_at',
    ];

    protected $hidden = [
        'meta_access_token',
        'custom_api_token',
        'sms_api_key',
    ];

    protected function casts(): array
    {
        return [
            'meta_connected_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
