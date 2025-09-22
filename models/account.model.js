const mongoose = require("mongoose");
const bcrypt = require('bcryptjs');
const generate = require("../helper/generate");
const accountSchema = new mongoose.Schema({
    fullName: { type: String, trim: true, required: true },
    email: { type: String, trim: true, lowercase: true, unique: true, required: true },
    // Password must be at least 8 chars, include letters and numbers
    password: { 
        type: String, 
        required: false,
        minlength: [8, 'Password must be at least 8 characters'],
        validate: {
            validator: function(v) {
                // require at least one letter and one number
                return !v || (/[A-Za-z]/.test(v) && /[0-9]/.test(v));
            },
            message: 'Password must contain at least one letter and one number'
        }
    },
    avatar: String,
    token:{
        type: String,
        default: generate.generateRandomString(30)
    },
    tokenExpiresAt: { type: Date, default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
    phone: { type: String, required: false },
    // allow legacy string ids or ObjectId refs
    role_id: { type: mongoose.Schema.Types.Mixed, ref: 'Role', default: null },
    status: { type: String, enum: ['active', 'inactive', 'suspended'], default: 'active' },
    deleted: {
        type: Boolean,
        default: false
    },
    deletedAt: Date,
    }, 
    { timestamps: true }
    
    );

// Hash password before save if modified
accountSchema.pre('save', async function(next) {
    try {
        if (this.isModified('password')) {
            const salt = await bcrypt.genSalt(10);
            this.password = await bcrypt.hash(this.password, salt);
        }
        next();
    } catch (err) {
        next(err);
    }
});

// Helper to compare passwords
accountSchema.methods.comparePassword = async function(candidate) {
    return bcrypt.compare(candidate, this.password);
};

const Account = mongoose.model("Account",accountSchema,"accounts");

module.exports = Account;