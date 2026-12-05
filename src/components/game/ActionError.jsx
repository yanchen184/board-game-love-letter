import React from 'react';
import PropTypes from 'prop-types';

/** 操作失敗時顯示的錯誤訊息 */
const ActionError = ({ message }) => {
  if (!message) return null;
  return (
    <div role="alert" className="mb-4 rounded-lg bg-red-500/90 px-4 py-3 text-white">
      {message}
    </div>
  );
};

ActionError.propTypes = {
  message: PropTypes.string,
};

ActionError.defaultProps = {
  message: null,
};

export default ActionError;
