<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WhatsappSetting extends Model
{
    protected $fillable = [
        'provider',
        'api_url',
        'phone_number_id',
        'meta_app_id',
        'meta_app_secret',
        'meta_config_id',
        'webhook_verify_token',
        'waba_id',
        'business_name',
        'connected_phone',
        'access_token',
        'default_country_code',
        'quick_message',
        'quick_media_url',
        'default_template_name',
        'default_template_lang',
        'sms_provider',
        'sms_api_url',
        'sms_api_key',
        'sms_sender_id',
        'sms_auto_fallback',
        'razorpay_key_id',
        'razorpay_key_secret',
    ];

    protected $hidden = [
        'access_token',
        'meta_app_secret',
        'sms_api_key',
        'razorpay_key_secret',
    ];

    protected function casts(): array
    {
        return [
            'sms_auto_fallback' => 'boolean',
        ];
    }

    public static function current(): self
    {
        return self::firstOrCreate([], [
            'provider' => 'meta_cloud',
            'default_country_code' => '91',
            'quick_message' => 'Hello {{name}}, thanks for connecting with us! Here is our latest update.',
            'default_template_lang' => 'en_US',
            'sms_provider' => 'disabled',
            'sms_auto_fallback' => false,
            'webhook_verify_token' => 'wa_client_verify_2026',
        ]);
    }
}
