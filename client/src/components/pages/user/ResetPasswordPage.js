import React, { useState } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert } from 'react-bootstrap';
import axios from '../../../configs/Apis';
import cookie from 'react-cookies';
import { useNavigate } from 'react-router-dom';

const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ password: '', confirm: '' });

  const validate = (p, c) => {
    p = String(p || '').trim();
    c = String(c || '').trim();
    let isValid = true;
    const newFieldErrors = { password: '', confirm: '' };

    if (!p) {
      newFieldErrors.password = 'Mật khẩu không được để trống!';
      isValid = false;
    } else if (p.length < 6) {
      newFieldErrors.password = 'Mật khẩu phải có ít nhất 6 ký tự!';
      isValid = false;
    }

    if (!c) {
      newFieldErrors.confirm = 'Xác nhận mật khẩu không được để trống!';
      isValid = false;
    } else if (p !== c) {
      newFieldErrors.confirm = 'Mật khẩu xác nhận không khớp!';
      isValid = false;
    }

    setFieldErrors(newFieldErrors);
    setError(isValid ? '' : 'Vui lòng kiểm tra lại các trường đã nhập.');
    return isValid;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Read values from DOM (handles autofill)
    const fd = new FormData(e.currentTarget);
    const p = fd.get('password') ?? password;
    const c = fd.get('confirm') ?? confirm;
    if (!validate(p, c)) {
      return;
    }
    setLoading(true);
    try {
  const tokenUser = cookie.load('tokenUser');
  const resp = await axios.post('/user/password/reset', { password: String(p).trim(), confirmPassword: String(c).trim(), tokenUser }, {
        headers: tokenUser ? { 'x-token-user': tokenUser } : {}
      });
      if (resp.data && resp.data.success) {
        setSuccess(resp.data.message || 'Đặt lại mật khẩu thành công!');
        cookie.remove('tokenUser', { path: '/' });
        setTimeout(() => navigate('/login'), 2000);
      } else {
        setError(resp.data?.message || 'Đặt lại mật khẩu thất bại.');
      }
    } catch (err) {
      // Log full response for debugging
      console.error('Reset password error', err?.response?.status, err?.response?.data || err.message || err);
      setError(err.response?.data?.message || 'Lỗi kết nối. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container className="py-5">
      <Row className="justify-content-center">
        <Col md={6} lg={5}>
          <Card>
            <Card.Header className="text-center">
              <h3>Đặt lại mật khẩu</h3>
            </Card.Header>
            <Card.Body>
              {error && (
                <Alert variant="danger" dismissible onClose={() => setError('')}>
                  {error}
                </Alert>
              )}
              {success && (
                <Alert variant="success" dismissible onClose={() => setSuccess('')}>
                  {success}
                </Alert>
              )}

              <Form onSubmit={handleSubmit} noValidate>
                <Form.Group className="mb-3">
                  <Form.Label>Mật khẩu mới</Form.Label>
                  <Form.Control
                    name="password"
                    type="password"
                    placeholder="Nhập mật khẩu mới"
                    value={password}
                    onChange={e => {
                      setPassword(e.target.value);
                      setFieldErrors(prev => ({ ...prev, password: '' }));
                      setError('');
                    }}
                    isInvalid={!!fieldErrors.password}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {fieldErrors.password}
                  </Form.Control.Feedback>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Xác nhận mật khẩu</Form.Label>
                  <Form.Control
                    name="confirm"
                    type="password"
                    placeholder="Xác nhận mật khẩu"
                    value={confirm}
                    onChange={e => {
                      setConfirm(e.target.value);
                      setFieldErrors(prev => ({ ...prev, confirm: '' }));
                      setError('');
                    }}
                    isInvalid={!!fieldErrors.confirm}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {fieldErrors.confirm}
                  </Form.Control.Feedback>
                </Form.Group>

                <div className="d-grid">
                  <Button type="submit" variant="primary" disabled={loading}>
                    {loading ? 'Đang lưu...' : 'Lưu mật khẩu'}
                  </Button>
                </div>
              </Form>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default ResetPasswordPage;