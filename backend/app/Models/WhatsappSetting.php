<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WhatsappSetting extends Model
{
    protected $fillable = [
        'provider',
        'api_url',
        'phone_number_id',
        'access_token',
        'default_country_code',
        'quick_message',
        'quick_media_url',
        'default_template_name',
        'default_template_lang',
    ];

    protected $hidden = [
        'access_token',
    ];

    public static function current(): self
    {
        return self::firstOrCreate([], [
            'provider' => 'test',
            'default_country_code' => '91',
            'quick_message' => 'Hello {{name}}, thanks for connecting with us! Here is our latest update.',
            'default_template_lang' => 'en_US',
        ]);
    }
}
