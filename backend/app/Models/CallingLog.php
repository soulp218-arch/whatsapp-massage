<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CallingLog extends Model
{
    protected $fillable = [
        'calling_lead_id',
        'user_id',
        'updated_by_name',
        'status',
        'note',
    ];

    public function lead(): BelongsTo
    {
        return $this->belongsTo(CallingLead::class, 'calling_lead_id');
    }
}
