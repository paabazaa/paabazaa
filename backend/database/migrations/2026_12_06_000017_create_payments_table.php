<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->string('payment_reference')->unique(); // Our internal reference
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('course_id')->nullable();
            $table->unsignedBigInteger('learning_path_id')->nullable();
            $table->unsignedBigInteger('subscription_id')->nullable();
            $table->enum('type', ['course_purchase', 'subscription', 'subscription_renewal', 'bundle', 'gift'])->default('course_purchase');
            $table->decimal('amount', 10, 2);
            $table->string('currency', 3)->default('USD');
            $table->string('gateway')->default('stripe'); // stripe, paystack, mobile_money
            $table->string('gateway_transaction_id')->nullable();
            $table->string('gateway_customer_id')->nullable();
            $table->enum('status', ['pending', 'processing', 'completed', 'failed', 'refunded', 'cancelled'])->default('pending');
            $table->json('gateway_response')->nullable();
            $table->json('metadata')->nullable(); // Discount code, etc.
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('refunded_at')->nullable();
            $table->text('failure_reason')->nullable();
            $table->timestamps();

            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('course_id')->references('id')->on('courses')->onDelete('set null');
            $table->foreign('learning_path_id')->references('id')->on('learning_paths')->onDelete('set null');
            $table->index(['user_id', 'status']);
            $table->index(['gateway_transaction_id']);
            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};