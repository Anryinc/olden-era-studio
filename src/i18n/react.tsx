import { Children, cloneElement, isValidElement, type ReactNode } from "react";
import { t } from "./index";

/** Translates plain string children (one level deep, plus <option> labels) of data-driven UI. */
export function translateChildren(children: ReactNode): ReactNode {
  if (typeof children === "string") return t(children);
  if (Array.isArray(children)) return Children.map(children, (child) => translateChildren(child));
  if (isValidElement<{ children?: ReactNode }>(children) && children.type === "option" && typeof children.props.children === "string") {
    return cloneElement(children, undefined, t(children.props.children));
  }
  return children;
}
